// Attendance maths. Pure functions (docs/API.md section 9, rules).
// "threshold" is a whole percentage such as 75. Everything uses whole-number arithmetic
// where it can, so a result that should be exactly 75% is never 74.99999.

// Counts the records, ignoring any that fall on a holiday.
// records: [{ date: "YYYY-MM-DD", status }]; holidays: [{ startDate, endDate }].
function countAttendance(records, holidays) {
  const counts = { attended: 0, absent: 0, cancelled: 0 };
  for (const record of records) {
    const isHoliday = holidays.some(
      (holiday) => record.date >= holiday.startDate && record.date <= holiday.endDate,
    );
    if (!isHoliday) counts[record.status] += 1;
  }
  return counts;
}

// Classes held = attended + absent. Cancelled, holiday and unmarked classes do not count.
function held({ attended, absent }) {
  return attended + absent;
}

function roundToOneDecimal(value) {
  return Math.round(value * 10) / 10;
}

// attended / held x 100, to one decimal place. null when no classes have been held.
function percentage(attended, heldCount) {
  if (heldCount === 0) return null;
  return roundToOneDecimal((attended * 100) / heldCount);
}

// The most classes that can still be skipped while staying at or above the threshold:
// the largest n with attended / (held + n) >= threshold / 100, never below 0.
// null when no classes have been held.
function canSkip(attended, heldCount, threshold) {
  if (heldCount === 0) return null;
  return Math.max(0, Math.floor((attended * 100) / threshold) - heldCount);
}

// The fewest classes to attend in a row to reach the threshold: the smallest n with
// (attended + n) / (held + n) >= threshold / 100. null when no classes have been held,
// or when it cannot be reached (threshold 100 with any absence).
function mustAttend(attended, heldCount, threshold) {
  if (heldCount === 0) return null;
  if (threshold === 100) return attended === heldCount ? 0 : null;
  const missing = threshold * heldCount - 100 * attended;
  return Math.max(0, Math.ceil(missing / (100 - threshold)));
}

// True when the percentage is below the threshold plus a 3 point buffer.
function isBelowBuffer(percentageValue, threshold) {
  return percentageValue !== null && percentageValue < threshold + 3;
}

// The figures of one statistics block (API.md section 9, GET /stats).
function summarise(counts, threshold) {
  const heldCount = held(counts);
  const percent = percentage(counts.attended, heldCount);
  return {
    held: heldCount,
    attended: counts.attended,
    absent: counts.absent,
    cancelled: counts.cancelled,
    percentage: percent,
    canSkip: canSkip(counts.attended, heldCount, threshold),
    mustAttend: mustAttend(counts.attended, heldCount, threshold),
    belowBuffer: isBelowBuffer(percent, threshold),
  };
}

// The what-if planner: the percentage after skipping the next "skip" classes.
// Skipped classes are held and not attended, so they add to held only. Changes nothing.
function simulate(counts, skip, threshold) {
  const heldCount = held(counts);
  const heldAfter = heldCount + skip;
  const resultPercentage = heldAfter === 0 ? null : percentage(counts.attended, heldAfter);
  return {
    currentPercentage: percentage(counts.attended, heldCount),
    resultPercentage,
    // Compared without rounding: 75 of 100 stays at 75%.
    staysAtOrAboveThreshold:
      heldAfter === 0 ? null : counts.attended * 100 >= threshold * heldAfter,
  };
}

module.exports = {
  countAttendance,
  held,
  percentage,
  canSkip,
  mustAttend,
  isBelowBuffer,
  summarise,
  simulate,
};
