const { buildNudges } = require('../../src/utils/nudges');

// 07:00 is 420 minutes, 14:30 is 870, 22:00 is 1320.
const NOON = 12 * 60;

const none = { occurrences: [], reminders: [], subjects: [], habits: [], minutesOfDay: NOON };
const habit = (overrides = {}) => ({
  id: 'h1',
  name: 'Water',
  unit: 'glasses',
  dailyTarget: 9,
  count: 0,
  ...overrides,
});

describe('reminderOverdue', () => {
  test('one nudge for each occurrence that is missed, none for done, skipped or pending', () => {
    const occurrence = (status, reminderId) => ({
      reminderId,
      title: 'Paracetamol',
      localTime: '08:30',
      status,
    });
    const nudges = buildNudges({
      ...none,
      occurrences: [
        occurrence('missed', 'r1'),
        occurrence('done', 'r2'),
        occurrence('skipped', 'r3'),
        occurrence('pending', 'r4'),
      ],
    });

    expect(nudges).toEqual([
      { type: 'reminderOverdue', message: 'Paracetamol was due at 08:30', targetId: 'r1' },
    ]);
  });
});

describe('stockLow', () => {
  const reminder = (stock) => ({ id: 'r1', title: 'Paracetamol', stock });

  test('a nudge when the stock is low, with the days left in the message', () => {
    const nudges = buildNudges({
      ...none,
      reminders: [reminder({ current: 5, daysLeft: 2, low: true })],
    });

    expect(nudges).toEqual([
      { type: 'stockLow', message: 'Paracetamol: 2 days of tablets left', targetId: 'r1' },
    ]);
  });

  test('says "1 day" for one day left', () => {
    const nudges = buildNudges({
      ...none,
      reminders: [reminder({ current: 2, daysLeft: 1, low: true })],
    });

    expect(nudges[0].message).toBe('Paracetamol: 1 day of tablets left');
  });

  test('no nudge when stock is fine or not tracked', () => {
    const nudges = buildNudges({
      ...none,
      reminders: [reminder({ current: 30, daysLeft: 15, low: false }), reminder(null)],
    });

    expect(nudges).toEqual([]);
  });
});

describe('attendanceLow', () => {
  const subject = (overrides = {}) => ({
    subjectId: 's1',
    subjectName: 'Physics',
    percentage: 70,
    belowBuffer: true,
    ...overrides,
  });

  test('a nudge for a subject below the buffer, with its percentage', () => {
    expect(buildNudges({ ...none, subjects: [subject()] })).toEqual([
      { type: 'attendanceLow', message: 'Physics is at 70%', targetId: 's1' },
    ]);
  });

  test('keeps a decimal percentage as it is', () => {
    const nudges = buildNudges({ ...none, subjects: [subject({ percentage: 72.5 })] });

    expect(nudges[0].message).toBe('Physics is at 72.5%');
  });

  test('no nudge for a subject at or above the buffer, or one with no classes held', () => {
    const nudges = buildNudges({
      ...none,
      subjects: [
        subject({ percentage: 80, belowBuffer: false }),
        subject({ percentage: null, belowBuffer: false }),
      ],
    });

    expect(nudges).toEqual([]);
  });
});

describe('habitBehind', () => {
  // Target 9 over the 15 hour window is 0.6 of a unit per hour.
  test('behind by the whole units missing at this time of day', () => {
    // At 13:00, 6 of 15 hours have passed: expected 3.6, so 0 done is 3 behind.
    const nudges = buildNudges({ ...none, habits: [habit()], minutesOfDay: 13 * 60 });

    expect(nudges).toEqual([
      { type: 'habitBehind', message: 'Water: 3 glasses behind', targetId: 'h1' },
    ]);
  });

  test('no nudge when less than one whole unit behind', () => {
    // At 13:00 expected is 3.6; a count of 3 is 0.6 behind.
    expect(buildNudges({ ...none, habits: [habit({ count: 3 })], minutesOfDay: 13 * 60 })).toEqual(
      [],
    );
  });

  test('a nudge when exactly one whole unit behind', () => {
    // At 12:00 expected is 3.0; a count of 2 is exactly 1 behind.
    const nudges = buildNudges({ ...none, habits: [habit({ count: 2 })], minutesOfDay: 12 * 60 });

    expect(nudges[0].message).toBe('Water: 1 glasses behind');
  });

  test('no nudge before 07:00, when none of the window has passed', () => {
    expect(buildNudges({ ...none, habits: [habit()], minutesOfDay: 6 * 60 + 59 })).toEqual([]);
  });

  test('after 22:00 the whole target is expected', () => {
    const nudges = buildNudges({ ...none, habits: [habit({ count: 4 })], minutesOfDay: 23 * 60 });

    expect(nudges[0].message).toBe('Water: 5 glasses behind');
  });

  test('no nudge when the target is met', () => {
    expect(buildNudges({ ...none, habits: [habit({ count: 9 })], minutesOfDay: 23 * 60 })).toEqual(
      [],
    );
  });
});

describe('order', () => {
  test('overdue reminder, then low stock, then low attendance, then habit behind', () => {
    const nudges = buildNudges({
      occurrences: [{ reminderId: 'r1', title: 'Pill', localTime: '08:00', status: 'missed' }],
      reminders: [{ id: 'r1', title: 'Pill', stock: { current: 1, daysLeft: 0, low: true } }],
      subjects: [{ subjectId: 's1', subjectName: 'Physics', percentage: 70, belowBuffer: true }],
      habits: [habit()],
      minutesOfDay: 13 * 60,
    });

    expect(nudges.map((item) => item.type)).toEqual([
      'reminderOverdue',
      'stockLow',
      'attendanceLow',
      'habitBehind',
    ]);
  });

  test('no nudges at all when there is nothing to say', () => {
    expect(buildNudges(none)).toEqual([]);
  });
});
