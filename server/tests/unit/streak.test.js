const { calculateStreak } = require('../../src/utils/streak');

// Target 8 (for example 8 glasses of water). Today is Thursday 17 December 2026.
const TARGET = 8;
const TODAY = '2026-12-17';

function log(date, count) {
  return { date, count };
}

describe('calculateStreak', () => {
  test('no logs: the streak is 0', () => {
    expect(calculateStreak([], TARGET, TODAY)).toBe(0);
  });

  test('today met and the days before it met: all of them count', () => {
    const logs = [log('2026-12-17', 8), log('2026-12-16', 9), log('2026-12-15', 8)];
    expect(calculateStreak(logs, TARGET, TODAY)).toBe(3);
  });

  test('today not yet met: the streak is counted from yesterday and is not broken', () => {
    const logs = [log('2026-12-17', 5), log('2026-12-16', 8), log('2026-12-15', 8)];
    expect(calculateStreak(logs, TARGET, TODAY)).toBe(2);
  });

  test('today has no log at all: the streak is counted from yesterday', () => {
    const logs = [log('2026-12-16', 8), log('2026-12-15', 8)];
    expect(calculateStreak(logs, TARGET, TODAY)).toBe(2);
  });

  test('only today met: the streak is 1', () => {
    expect(calculateStreak([log('2026-12-17', 8)], TARGET, TODAY)).toBe(1);
  });

  test('a day below target breaks the streak: older met days do not count', () => {
    const logs = [
      log('2026-12-17', 8),
      log('2026-12-16', 8),
      log('2026-12-15', 7), // one short: the streak stops here
      log('2026-12-14', 8),
      log('2026-12-13', 8),
    ];
    expect(calculateStreak(logs, TARGET, TODAY)).toBe(2);
  });

  test('a missing day breaks the streak', () => {
    const logs = [log('2026-12-17', 8), log('2026-12-15', 8), log('2026-12-14', 8)];
    expect(calculateStreak(logs, TARGET, TODAY)).toBe(1);
  });

  test('yesterday not met and today not met: the streak is 0', () => {
    const logs = [log('2026-12-17', 3), log('2026-12-16', 7), log('2026-12-15', 8)];
    expect(calculateStreak(logs, TARGET, TODAY)).toBe(0);
  });

  test('a count of exactly the target is met, and a count of 0 is not', () => {
    expect(calculateStreak([log('2026-12-17', 8)], TARGET, TODAY)).toBe(1);
    expect(calculateStreak([log('2026-12-17', 0)], TARGET, TODAY)).toBe(0);
  });

  test('works for a decimal target', () => {
    const logs = [log('2026-12-17', 3), log('2026-12-16', 2.9)];
    expect(calculateStreak(logs, 3, TODAY)).toBe(1);
    expect(calculateStreak([log('2026-12-17', 2.5)], 2.5, TODAY)).toBe(1);
  });

  test('logs after today are ignored', () => {
    const logs = [log('2026-12-18', 8), log('2026-12-19', 8), log('2026-12-16', 8)];
    expect(calculateStreak(logs, TARGET, TODAY)).toBe(1);
  });

  test('the order of the logs does not matter', () => {
    const logs = [log('2026-12-15', 8), log('2026-12-17', 8), log('2026-12-16', 8)];
    expect(calculateStreak(logs, TARGET, TODAY)).toBe(3);
  });

  test('a streak runs across a month and a year boundary', () => {
    const logs = [log('2027-01-02', 8), log('2027-01-01', 8), log('2026-12-31', 8)];
    expect(calculateStreak(logs, TARGET, '2027-01-02')).toBe(3);
  });

  test('the target is the one passed in: raising it can end a streak', () => {
    const logs = [log('2026-12-17', 8), log('2026-12-16', 8)];
    expect(calculateStreak(logs, 8, TODAY)).toBe(2);
    expect(calculateStreak(logs, 10, TODAY)).toBe(0);
  });
});
