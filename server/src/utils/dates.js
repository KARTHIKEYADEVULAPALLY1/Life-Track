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

module.exports = { isValidTimeZone, isValidTimeOfDay, areMealTimesInOrder, todayInTimeZone };
