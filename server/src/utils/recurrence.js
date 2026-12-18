const { DateTime } = require('luxon');

const { addDays } = require('./dates');

// Works out when a reminder is due. Pure functions: nothing here reads the database.
// A "reminder" is a plain object with the Reminder fields; "events" are the done/skipped
// marks as { scheduledAt, status }. Rules: docs/API.md section 5 and DATABASE.md section 3.

function weekdayOf(date) {
  // Luxon: Monday = 1 ... Sunday = 7. The app uses 0 = Sunday ... 6 = Saturday.
  return DateTime.fromISO(date, { zone: 'utc' }).weekday % 7;
}

function localDate(moment, timeZone) {
  return DateTime.fromJSDate(moment, { zone: timeZone }).toISODate();
}

function localTime(moment, timeZone) {
  return DateTime.fromJSDate(moment, { zone: timeZone }).toFormat('HH:mm');
}

// Does the schedule have occurrences on this local date?
function isScheduledDate(reminder, date) {
  if (date < reminder.startDate) return false;
  if (reminder.endDate && date > reminder.endDate) return false;
  return reminder.daysOfWeek.includes(weekdayOf(date));
}

// The first moment of a local date and of the next one, as UTC dates: [start, end).
function dayBounds(date, timeZone) {
  const start = DateTime.fromISO(date, { zone: timeZone }).startOf('day');
  return { start: start.toJSDate(), end: start.plus({ days: 1 }).toJSDate() };
}

// The first date a recurring reminder is due, or null if it never is
// (for example the end date comes before the first chosen weekday).
function firstScheduledDate(reminder) {
  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(reminder.startDate, offset);
    if (isScheduledDate(reminder, date)) return date;
  }
  return null;
}

// The moments (UTC) a reminder is due on one local date, in time order,
// never before the reminder was created.
function scheduledMoments(reminder, date, timeZone) {
  let moments;
  if (reminder.type === 'oneTime') {
    moments = localDate(reminder.oneTimeAt, timeZone) === date ? [reminder.oneTimeAt] : [];
  } else if (isScheduledDate(reminder, date)) {
    moments = reminder.timesOfDay.map((time) =>
      DateTime.fromISO(`${date}T${time}`, { zone: timeZone }).toJSDate(),
    );
  } else {
    moments = [];
  }
  return moments
    .filter((moment) => moment >= reminder.createdAt)
    .sort((first, second) => first - second);
}

// True if this moment is a real occurrence of the reminder (used before saving a mark).
function isOccurrence(reminder, scheduledAt, timeZone) {
  const date = localDate(scheduledAt, timeZone);
  return scheduledMoments(reminder, date, timeZone).some(
    (moment) => moment.getTime() === scheduledAt.getTime(),
  );
}

function statusOf(moment, mark, reminder, now) {
  if (mark) return mark.status;
  if (moment > now) return 'pending';
  // Occurrences from before the last edit are not held against the user.
  return moment < reminder.updatedAt ? null : 'missed';
}

// The occurrences on one local date: [{ scheduledAt, localTime, status }] in time order.
// Status is pending, done, skipped or missed. A marked occurrence stays listed at the time
// it was marked even if the schedule changed since; unmarked ones before the last edit
// are left out.
function occurrencesOnDate(reminder, events, date, timeZone, now = new Date()) {
  const marks = new Map(events.map((event) => [event.scheduledAt.getTime(), event]));
  const moments = new Map(
    scheduledMoments(reminder, date, timeZone).map((moment) => [moment.getTime(), moment]),
  );
  // Marks that no longer match the schedule still appear, at their own stored time.
  for (const event of events) {
    if (localDate(event.scheduledAt, timeZone) === date) {
      moments.set(event.scheduledAt.getTime(), event.scheduledAt);
    }
  }

  return [...moments.values()]
    .sort((first, second) => first - second)
    .map((moment) => ({
      scheduledAt: moment,
      localTime: localTime(moment, timeZone),
      status: statusOf(moment, marks.get(moment.getTime()), reminder, now),
    }))
    .filter((occurrence) => occurrence.status !== null);
}

// The occurrences from "fromDate" to "toDate" (both included), oldest first.
function occurrencesInRange(reminder, events, fromDate, toDate, timeZone, now = new Date()) {
  const occurrences = [];
  for (let date = fromDate; date <= toDate; date = addDays(date, 1)) {
    occurrences.push(...occurrencesOnDate(reminder, events, date, timeZone, now));
  }
  return occurrences;
}

module.exports = {
  dayBounds,
  firstScheduledDate,
  isOccurrence,
  occurrencesOnDate,
  occurrencesInRange,
  localDate,
  localTime,
};
