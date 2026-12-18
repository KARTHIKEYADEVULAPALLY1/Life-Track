const { DateTime, IANAZone } = require('luxon');

// Date and time helpers. All pure functions: same input, same answer.
// Date-only values are "YYYY-MM-DD" strings in the user's time zone;
// times of day are "HH:mm" strings (docs/DATABASE.md section 1).

const TIME_OF_DAY_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

// True for a real IANA zone name such as "Asia/Kolkata".
function isValidTimeZone(timeZone) {
  return typeof timeZone === 'string' && IANAZone.isValidZone(timeZone);
}

// True for "00:00" to "23:59".
function isValidTimeOfDay(value) {
  return typeof value === 'string' && TIME_OF_DAY_PATTERN.test(value);
}

// "HH:mm" strings sort correctly as text, so plain comparison is enough.
function areMealTimesInOrder(mealTimes) {
  return mealTimes.breakfast < mealTimes.lunch && mealTimes.lunch < mealTimes.dinner;
}

// Today's date where the user is, not where the server is.
// "now" can be passed in so tests can pick the moment.
function todayInTimeZone(timeZone, now = new Date()) {
  return DateTime.fromJSDate(now, { zone: timeZone }).toISODate();
}

// Minutes since midnight where the user is, for example 13:30 is 810.
function minutesOfDayInTimeZone(timeZone, now = new Date()) {
  const { hour, minute } = DateTime.fromJSDate(now, { zone: timeZone });
  return hour * 60 + minute;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// True for a real calendar date written "YYYY-MM-DD". "2026-02-30" is not real.
function isValidDateString(value) {
  return typeof value === 'string' && DATE_PATTERN.test(value) && DateTime.fromISO(value).isValid;
}

// The date n days after (or before, if n is negative) a "YYYY-MM-DD" date.
// A date with no time zone is just a calendar day, so UTC is used to count days.
function addDays(date, n) {
  return DateTime.fromISO(date, { zone: 'utc' }).plus({ days: n }).toISODate();
}

// The number of days from one "YYYY-MM-DD" date to another. Negative if "to" is earlier.
function daysBetween(from, to) {
  const start = DateTime.fromISO(from, { zone: 'utc' });
  const end = DateTime.fromISO(to, { zone: 'utc' });
  return Math.round(end.diff(start, 'days').days);
}

// The day of the week of a "YYYY-MM-DD" date: 0 = Sunday ... 6 = Saturday.
function weekdayOf(date) {
  // Luxon counts Monday = 1 ... Sunday = 7.
  return DateTime.fromISO(date, { zone: 'utc' }).weekday % 7;
}

module.exports = {
  isValidTimeZone,
  isValidTimeOfDay,
  areMealTimesInOrder,
  todayInTimeZone,
  minutesOfDayInTimeZone,
  isValidDateString,
  addDays,
  daysBetween,
  weekdayOf,
};
