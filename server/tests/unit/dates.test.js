const {
  isValidTimeZone,
  isValidTimeOfDay,
  areMealTimesInOrder,
  todayInTimeZone,
} = require('../../src/utils/dates');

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
