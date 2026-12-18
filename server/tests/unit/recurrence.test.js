const {
  isOccurrence,
  occurrencesOnDate,
  occurrencesInRange,
} = require('../../src/utils/recurrence');

const KOLKATA = 'Asia/Kolkata'; // UTC+5:30, no daylight saving
const NEW_YORK = 'America/New_York';

// 2026-12-18 is a Friday. 08:30 in Kolkata is 03:00 UTC.
function recurring(overrides = {}) {
  return {
    type: 'recurring',
    timesOfDay: ['08:30', '20:30'],
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    startDate: '2026-12-01',
    endDate: null,
    oneTimeAt: null,
    createdAt: new Date('2026-11-30T00:00:00Z'),
    updatedAt: new Date('2026-11-30T00:00:00Z'),
    ...overrides,
  };
}

const LONG_AFTER = new Date('2027-01-01T00:00:00Z');

function times(occurrences) {
  return occurrences.map((occurrence) => occurrence.localTime);
}

test('a daily reminder has one occurrence per time of day, in time order', () => {
  const result = occurrencesOnDate(recurring(), [], '2026-12-18', KOLKATA, LONG_AFTER);
  expect(times(result)).toEqual(['08:30', '20:30']);
  expect(result[0].scheduledAt.toISOString()).toBe('2026-12-18T03:00:00.000Z');
});

test('only the chosen days of the week count (0 = Sunday)', () => {
  const mondayAndFriday = recurring({ daysOfWeek: [1, 5] });
  expect(occurrencesOnDate(mondayAndFriday, [], '2026-12-18', KOLKATA, LONG_AFTER)).toHaveLength(2); // Friday
  expect(occurrencesOnDate(mondayAndFriday, [], '2026-12-19', KOLKATA, LONG_AFTER)).toHaveLength(0); // Saturday
  const sundayOnly = recurring({ daysOfWeek: [0] });
  expect(occurrencesOnDate(sundayOnly, [], '2026-12-20', KOLKATA, LONG_AFTER)).toHaveLength(2);
});

test('nothing happens before the start date or after the end date', () => {
  const reminder = recurring({ startDate: '2026-12-10', endDate: '2026-12-12' });
  const on = (date) => occurrencesOnDate(reminder, [], date, KOLKATA, LONG_AFTER).length;
  expect(on('2026-12-09')).toBe(0);
  expect(on('2026-12-10')).toBe(2);
  expect(on('2026-12-12')).toBe(2);
  expect(on('2026-12-13')).toBe(0);
});

test('there are no occurrences before the reminder was created', () => {
  // Created on the 18th at 10:00 Kolkata (04:30 UTC): the 08:30 slot that day is already gone.
  const reminder = recurring({
    startDate: '2026-12-01',
    createdAt: new Date('2026-12-18T04:30:00Z'),
    updatedAt: new Date('2026-12-18T04:30:00Z'),
  });
  expect(times(occurrencesOnDate(reminder, [], '2026-12-18', KOLKATA, LONG_AFTER))).toEqual([
    '20:30',
  ]);
  expect(occurrencesOnDate(reminder, [], '2026-12-17', KOLKATA, LONG_AFTER)).toHaveLength(0);
});

test('a one-time reminder happens once, on its own day', () => {
  const reminder = {
    type: 'oneTime',
    timesOfDay: [],
    daysOfWeek: [],
    startDate: null,
    endDate: null,
    oneTimeAt: new Date('2026-12-20T09:00:00Z'), // 14:30 in Kolkata
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
  };
  const result = occurrencesOnDate(reminder, [], '2026-12-20', KOLKATA, LONG_AFTER);
  expect(times(result)).toEqual(['14:30']);
  expect(occurrencesOnDate(reminder, [], '2026-12-21', KOLKATA, LONG_AFTER)).toHaveLength(0);
  expect(occurrencesOnDate(reminder, [], '2026-12-19', KOLKATA, LONG_AFTER)).toHaveLength(0);
});

test('status is pending in the future, missed in the past, and the mark when marked', () => {
  const reminder = recurring();
  const now = new Date('2026-12-18T10:00:00Z'); // after 08:30, before 20:30 Kolkata
  const marks = [{ scheduledAt: new Date('2026-12-18T03:00:00Z'), status: 'skipped' }];

  const unmarked = occurrencesOnDate(reminder, [], '2026-12-18', KOLKATA, now);
  expect(unmarked.map((o) => o.status)).toEqual(['missed', 'pending']);

  const marked = occurrencesOnDate(reminder, marks, '2026-12-18', KOLKATA, now);
  expect(marked.map((o) => o.status)).toEqual(['skipped', 'pending']);
});

test('unmarked occurrences before the last edit are not shown as missed', () => {
  const now = new Date('2026-12-18T10:00:00Z');
  const edited = recurring({ updatedAt: new Date('2026-12-18T09:00:00Z') });
  const result = occurrencesOnDate(edited, [], '2026-12-18', KOLKATA, now);
  expect(times(result)).toEqual(['20:30']);
});

test('a mark stays listed at its stored time after the schedule changes', () => {
  const now = new Date('2026-12-18T10:00:00Z');
  const marks = [{ scheduledAt: new Date('2026-12-18T03:00:00Z'), status: 'done' }]; // 08:30
  const edited = recurring({
    timesOfDay: ['09:00'],
    updatedAt: new Date('2026-12-18T09:00:00Z'),
  });
  const result = occurrencesOnDate(edited, marks, '2026-12-18', KOLKATA, now);
  expect(result.map((o) => [o.localTime, o.status])).toEqual([['08:30', 'done']]);
});

test('isOccurrence accepts real occurrences only', () => {
  const reminder = recurring({ daysOfWeek: [5] });
  expect(isOccurrence(reminder, new Date('2026-12-18T03:00:00Z'), KOLKATA)).toBe(true);
  expect(isOccurrence(reminder, new Date('2026-12-18T03:01:00Z'), KOLKATA)).toBe(false);
  expect(isOccurrence(reminder, new Date('2026-12-19T03:00:00Z'), KOLKATA)).toBe(false);
});

test('a reminder at the same clock time keeps that time across a daylight-saving change', () => {
  // New York clocks went forward on 2026-03-08, so 09:00 moves from 14:00 UTC to 13:00 UTC.
  const reminder = recurring({
    timesOfDay: ['09:00'],
    startDate: '2026-03-01',
    createdAt: new Date('2026-02-01T00:00:00Z'),
    updatedAt: new Date('2026-02-01T00:00:00Z'),
  });
  const before = occurrencesOnDate(reminder, [], '2026-03-07', NEW_YORK, LONG_AFTER);
  const after = occurrencesOnDate(reminder, [], '2026-03-09', NEW_YORK, LONG_AFTER);
  expect(before[0].scheduledAt.toISOString()).toBe('2026-03-07T14:00:00.000Z');
  expect(after[0].scheduledAt.toISOString()).toBe('2026-03-09T13:00:00.000Z');
  expect(before[0].localTime).toBe('09:00');
  expect(after[0].localTime).toBe('09:00');
});

test('occurrencesInRange lists every day from the first to the last date, oldest first', () => {
  const reminder = recurring({ timesOfDay: ['08:30'], daysOfWeek: [1, 5] });
  // 2026-12-14 Mon, 15 Tue ... 18 Fri, 19 Sat, 20 Sun, 21 Mon
  const result = occurrencesInRange(reminder, [], '2026-12-14', '2026-12-21', KOLKATA, LONG_AFTER);
  expect(result.map((o) => o.scheduledAt.toISOString())).toEqual([
    '2026-12-14T03:00:00.000Z',
    '2026-12-18T03:00:00.000Z',
    '2026-12-21T03:00:00.000Z',
  ]);
});
