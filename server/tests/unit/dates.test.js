const {
  isValidTimeZone,
  isValidTimeOfDay,
  areMealTimesInOrder,
  todayInTimeZone,
  minutesOfDayInTimeZone,
  isValidDateString,
  addDays,
  daysBetween,
  weekdayOf,
} = require('../../src/utils/dates');

describe('isValidDateString', () => {
  test('accepts real dates, including 29 February in a leap year', () => {
    expect(isValidDateString('2026-12-17')).toBe(true);
    expect(isValidDateString('2028-02-29')).toBe(true);
  });

  test('rejects impossible dates, wrong shapes and other types', () => {
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('2027-02-29')).toBe(false);
    expect(isValidDateString('2026-13-01')).toBe(false);
    expect(isValidDateString('2026-1-5')).toBe(false);
    expect(isValidDateString('2026-12-17T10:00:00Z')).toBe(false);
    expect(isValidDateString('')).toBe(false);
    expect(isValidDateString(20261217)).toBe(false);
    expect(isValidDateString(undefined)).toBe(false);
  });
});

describe('addDays', () => {
  test('moves forward and back across month, year and leap-day boundaries', () => {
    expect(addDays('2026-12-17', -1)).toBe('2026-12-16');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2026-12-17', 0)).toBe('2026-12-17');
  });
});

describe('isValidTimeZone', () => {
  test('accepts real zone names', () => {
    expect(isValidTimeZone('Asia/Kolkata')).toBe(true);
    expect(isValidTimeZone('Europe/London')).toBe(true);
  });

  test('rejects anything else', () => {
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
    expect(isValidTimeZone(undefined)).toBe(false);
    expect(isValidTimeZone(5)).toBe(false);
  });
});

describe('isValidTimeOfDay', () => {
  test('accepts 24-hour HH:mm', () => {
    expect(isValidTimeOfDay('00:00')).toBe(true);
    expect(isValidTimeOfDay('08:30')).toBe(true);
    expect(isValidTimeOfDay('23:59')).toBe(true);
  });

  test('rejects wrong shapes and impossible times', () => {
    expect(isValidTimeOfDay('24:00')).toBe(false);
    expect(isValidTimeOfDay('12:60')).toBe(false);
    expect(isValidTimeOfDay('8:30')).toBe(false);
    expect(isValidTimeOfDay('08:30:00')).toBe(false);
    expect(isValidTimeOfDay(830)).toBe(false);
  });
});

describe('areMealTimesInOrder', () => {
  test('is true only for breakfast, then lunch, then dinner', () => {
    expect(areMealTimesInOrder({ breakfast: '08:00', lunch: '13:00', dinner: '20:00' })).toBe(true);
    expect(areMealTimesInOrder({ breakfast: '13:00', lunch: '08:00', dinner: '20:00' })).toBe(
      false,
    );
    expect(areMealTimesInOrder({ breakfast: '08:00', lunch: '13:00', dinner: '13:00' })).toBe(
      false,
    );
  });
});

describe('todayInTimeZone', () => {
  // 19:30 UTC on 17 December is already 01:00 on 18 December in India.
  const lateEveningUtc = new Date('2026-12-17T19:30:00.000Z');

  test('uses the user time zone, not UTC', () => {
    expect(todayInTimeZone('Asia/Kolkata', lateEveningUtc)).toBe('2026-12-18');
    expect(todayInTimeZone('UTC', lateEveningUtc)).toBe('2026-12-17');
    expect(todayInTimeZone('America/New_York', lateEveningUtc)).toBe('2026-12-17');
  });
});

describe('daysBetween', () => {
  test('counts days forwards, backwards and across a month end', () => {
    expect(daysBetween('2026-12-17', '2026-12-22')).toBe(5);
    expect(daysBetween('2026-12-17', '2026-12-17')).toBe(0);
    expect(daysBetween('2026-12-22', '2026-12-17')).toBe(-5);
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
  });
});

describe('weekdayOf', () => {
  test('0 is Sunday and 6 is Saturday', () => {
    expect(weekdayOf('2026-12-20')).toBe(0); // Sunday
    expect(weekdayOf('2026-12-21')).toBe(1); // Monday
    expect(weekdayOf('2026-12-18')).toBe(5); // Friday
    expect(weekdayOf('2026-12-19')).toBe(6); // Saturday
  });
});

describe('minutesOfDayInTimeZone', () => {
  test('is the local clock time in minutes since midnight', () => {
    // 08:00 UTC is 13:30 in Asia/Kolkata (UTC+5:30) and 00:00 in Asia/Kolkata at 18:30 UTC.
    expect(minutesOfDayInTimeZone('Asia/Kolkata', new Date('2026-12-17T08:00:00Z'))).toBe(810);
    expect(minutesOfDayInTimeZone('Asia/Kolkata', new Date('2026-12-17T18:30:00Z'))).toBe(0);
    expect(minutesOfDayInTimeZone('UTC', new Date('2026-12-17T23:59:00Z'))).toBe(1439);
  });
});
