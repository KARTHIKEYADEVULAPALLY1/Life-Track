const { buildIcs, icsFileName } = require('../../src/utils/ics');

const KOLKATA = 'Asia/Kolkata';

function recurring(overrides = {}) {
  return {
    title: 'Paracetamol',
    type: 'recurring',
    timesOfDay: ['08:30', '20:30'],
    daysOfWeek: [1, 5],
    startDate: '2026-12-18',
    endDate: null,
    oneTimeAt: null,
    notes: 'After food',
    medicine: { dose: '500 mg' },
    ...overrides,
  };
}

function countOf(text, needle) {
  return text.split(needle).length - 1;
}

test('a recurring reminder gets one event per time of day with a weekly rule', () => {
  const text = buildIcs(recurring(), KOLKATA);
  expect(countOf(text, 'BEGIN:VEVENT')).toBe(2);
  expect(text).toContain('SUMMARY:Paracetamol');
  expect(text).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,FR');
  expect(text).toContain('DTSTART:20261218T083000');
  expect(text).toContain('DTSTART:20261218T203000');
  expect(text).not.toContain('UNTIL');
});

test('the end date becomes UNTIL on the last day', () => {
  const text = buildIcs(recurring({ endDate: '2026-12-31' }), KOLKATA);
  expect(text).toContain('UNTIL=20261231T235959');
});

test('the first event starts on the first chosen weekday on or after the start date', () => {
  // 2026-12-18 is a Friday; a Monday-only reminder first happens on Monday the 21st.
  const text = buildIcs(recurring({ daysOfWeek: [1], timesOfDay: ['09:00'] }), KOLKATA);
  expect(text).toContain('DTSTART:20261221T090000');
});

test('every event has an alert that goes off at the event time', () => {
  const text = buildIcs(recurring(), KOLKATA);
  expect(countOf(text, 'BEGIN:VALARM')).toBe(2);
  expect(text).toMatch(/TRIGGER:-PT0S/); // zero seconds before the start
  expect(text).toContain('ACTION:DISPLAY');
});

test('a one-time reminder is one event with no recurrence rule, in the user time zone', () => {
  const oneTime = recurring({
    type: 'oneTime',
    timesOfDay: [],
    daysOfWeek: [],
    startDate: null,
    oneTimeAt: new Date('2026-12-20T09:00:00Z'), // 14:30 in Kolkata
  });
  const text = buildIcs(oneTime, KOLKATA);
  expect(countOf(text, 'BEGIN:VEVENT')).toBe(1);
  expect(text).toContain('DTSTART:20261220T143000');
  expect(text).not.toContain('RRULE');
});

test('the dose and notes go into the description', () => {
  const text = buildIcs(recurring(), KOLKATA);
  expect(text).toContain('Dose: 500 mg');
  expect(text).toContain('After food');
});

test('a reminder that never happens cannot be exported', () => {
  const never = recurring({ daysOfWeek: [1], endDate: '2026-12-18' });
  expect(() => buildIcs(never, KOLKATA)).toThrow(/no dates/);
});

test('the file name is made safe from the title', () => {
  expect(icsFileName('Paracetamol')).toBe('paracetamol.ics');
  expect(icsFileName('Vitamin D (2000 IU)')).toBe('vitamin-d-2000-iu.ics');
  expect(icsFileName('???')).toBe('reminder.ics');
});
