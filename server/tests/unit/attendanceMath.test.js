const {
  countAttendance,
  held,
  percentage,
  canSkip,
  mustAttend,
  isBelowBuffer,
  summarise,
  simulate,
} = require('../../src/utils/attendanceMath');

// Every expected number below was worked out by hand from the rules in docs/API.md section 9.

const counts = (attended, absent, cancelled = 0) => ({ attended, absent, cancelled });

describe('countAttendance', () => {
  test('counts each status', () => {
    const records = [
      { date: '2026-12-14', status: 'attended' },
      { date: '2026-12-15', status: 'attended' },
      { date: '2026-12-16', status: 'absent' },
      { date: '2026-12-17', status: 'cancelled' },
    ];
    expect(countAttendance(records, [])).toEqual(counts(2, 1, 1));
  });

  test('records on a holiday date are not counted, whichever end of the range they sit on', () => {
    const records = [
      { date: '2026-12-23', status: 'attended' }, // before the holiday: counted
      { date: '2026-12-24', status: 'absent' }, // first day of the holiday: not counted
      { date: '2026-12-26', status: 'attended' }, // last day of the holiday: not counted
      { date: '2026-12-28', status: 'absent' }, // after the holiday: counted
    ];
    const holidays = [{ startDate: '2026-12-24', endDate: '2026-12-26' }];
    expect(countAttendance(records, holidays)).toEqual(counts(1, 1, 0));
  });
});

describe('held and percentage', () => {
  test('cancelled classes are not held: 3 attended, 1 absent, 5 cancelled is 4 held, 75%', () => {
    const c = counts(3, 1, 5);
    expect(held(c)).toBe(4);
    expect(percentage(c.attended, held(c))).toBe(75);
  });

  test('the percentage has one decimal place: 2 of 3 is 66.7', () => {
    expect(percentage(2, 3)).toBe(66.7);
  });

  test('no classes held gives null, not 0 and not NaN', () => {
    expect(percentage(0, 0)).toBeNull();
  });
});

describe('canSkip and mustAttend', () => {
  test('above the threshold: 16 of 20 (80%) can skip 1 and must attend 0', () => {
    // 16/21 = 76.2% is fine; 16/22 = 72.7% is not.
    expect(canSkip(16, 20, 75)).toBe(1);
    expect(mustAttend(16, 20, 75)).toBe(0);
  });

  test('more room: 9 of 10 (90%) can skip 2', () => {
    // 9/12 = 75% exactly is allowed; 9/13 = 69.2% is not.
    expect(canSkip(9, 10, 75)).toBe(2);
  });

  test('exactly 75%: 30 of 40 can skip 0 and must attend 0', () => {
    expect(percentage(30, 40)).toBe(75);
    expect(canSkip(30, 40, 75)).toBe(0);
    expect(mustAttend(30, 40, 75)).toBe(0);
  });

  test('below 75%: 14 of 20 (70%) can skip 0 and must attend 4', () => {
    // 17/23 = 73.9% is not enough; 18/24 = 75% exactly is.
    expect(canSkip(14, 20, 75)).toBe(0);
    expect(mustAttend(14, 20, 75)).toBe(4);
  });

  test('a threshold other than 75: 7 of 10 at 60% can skip 1', () => {
    // 7/11 = 63.6% is fine; 7/12 = 58.3% is not.
    expect(canSkip(7, 10, 60)).toBe(1);
  });

  test('no classes held gives null for both', () => {
    expect(canSkip(0, 0, 75)).toBeNull();
    expect(mustAttend(0, 0, 75)).toBeNull();
  });

  test('threshold 100: perfect attendance can skip 0; with an absence it cannot be reached', () => {
    expect(canSkip(5, 5, 100)).toBe(0);
    expect(mustAttend(5, 5, 100)).toBe(0);
    expect(canSkip(5, 6, 100)).toBe(0);
    expect(mustAttend(5, 6, 100)).toBeNull();
  });
});

describe('isBelowBuffer', () => {
  test('is true below the threshold plus 3 points, false from there up, false with no classes', () => {
    expect(isBelowBuffer(77.9, 75)).toBe(true);
    expect(isBelowBuffer(78, 75)).toBe(false);
    expect(isBelowBuffer(75, 75)).toBe(true);
    expect(isBelowBuffer(null, 75)).toBe(false);
  });
});

describe('summarise', () => {
  test('matches the overall example in API.md: 30 attended, 10 absent, 1 cancelled', () => {
    expect(summarise(counts(30, 10, 1), 75)).toEqual({
      held: 40,
      attended: 30,
      absent: 10,
      cancelled: 1,
      percentage: 75,
      canSkip: 0,
      mustAttend: 0,
      belowBuffer: true,
    });
  });

  test('matches the Physics example in API.md: 14 attended, 6 absent', () => {
    expect(summarise(counts(14, 6), 75)).toMatchObject({
      held: 20,
      percentage: 70,
      canSkip: 0,
      mustAttend: 4,
      belowBuffer: true,
    });
  });

  test('with no classes held every figure but the counts is null or false', () => {
    expect(summarise(counts(0, 0, 2), 75)).toEqual({
      held: 0,
      attended: 0,
      absent: 0,
      cancelled: 2,
      percentage: null,
      canSkip: null,
      mustAttend: null,
      belowBuffer: false,
    });
  });
});

describe('simulate', () => {
  test('16 of 20 skipping 2 gives 72.7%, below 75', () => {
    expect(simulate(counts(16, 4), 2, 75)).toEqual({
      currentPercentage: 80,
      resultPercentage: 72.7,
      staysAtOrAboveThreshold: false,
    });
  });

  test('16 of 20 skipping 1 gives 76.2%, still above 75', () => {
    expect(simulate(counts(16, 4), 1, 75)).toMatchObject({
      resultPercentage: 76.2,
      staysAtOrAboveThreshold: true,
    });
  });

  test('landing exactly on the threshold stays at or above it', () => {
    // 9 of 10 skipping 2 is 9/12 = 75%.
    expect(simulate(counts(9, 1), 2, 75)).toMatchObject({
      resultPercentage: 75,
      staysAtOrAboveThreshold: true,
    });
  });

  test('skipping 0 changes nothing', () => {
    expect(simulate(counts(16, 4), 0, 75)).toMatchObject({ resultPercentage: 80 });
  });

  test('no classes held: current is null, skipping some gives 0%, skipping none gives null', () => {
    expect(simulate(counts(0, 0), 3, 75)).toEqual({
      currentPercentage: null,
      resultPercentage: 0,
      staysAtOrAboveThreshold: false,
    });
    expect(simulate(counts(0, 0), 0, 75)).toEqual({
      currentPercentage: null,
      resultPercentage: null,
      staysAtOrAboveThreshold: null,
    });
  });
});
