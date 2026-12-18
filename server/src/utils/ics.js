const { createEvents } = require('ics');
const { DateTime } = require('luxon');

const { firstScheduledDate } = require('./recurrence');

// Builds the .ics calendar file for one reminder (docs/API.md section 5, GET /:id/ics).
// Times are written as local ("floating") times, so a daily 08:30 stays 08:30 on the
// clock across daylight-saving changes. Pure function: returns the file text.

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

// [year, month, day, hour, minute] from "YYYY-MM-DD" and "HH:mm".
function localParts(date, time) {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  return [year, month, day, hour, minute];
}

// "FREQ=WEEKLY;BYDAY=MO,FR;UNTIL=20261231T235959"
function recurrenceRule(reminder) {
  const days = [...reminder.daysOfWeek].sort().map((day) => DAY_CODES[day]);
  let rule = `FREQ=WEEKLY;BYDAY=${days.join(',')}`;
  if (reminder.endDate) rule += `;UNTIL=${reminder.endDate.replaceAll('-', '')}T235959`;
  return rule;
}

function describe(reminder) {
  const parts = [];
  if (reminder.medicine && reminder.medicine.dose) parts.push(`Dose: ${reminder.medicine.dose}`);
  if (reminder.notes) parts.push(reminder.notes);
  return parts.join('\n');
}

function eventsFor(reminder, timeZone) {
  const base = {
    title: reminder.title,
    description: describe(reminder),
    startInputType: 'local',
    startOutputType: 'local',
    duration: { minutes: 15 },
    // The alert goes off at the event time, not before it.
    alarms: [
      { action: 'display', description: reminder.title, trigger: { minutes: 0, before: true } },
    ],
  };

  if (reminder.type === 'oneTime') {
    const start = DateTime.fromJSDate(reminder.oneTimeAt, { zone: timeZone });
    return [{ ...base, start: localParts(start.toISODate(), start.toFormat('HH:mm')) }];
  }

  const firstDate = firstScheduledDate(reminder);
  if (firstDate === null) return [];
  return reminder.timesOfDay.map((time) => ({
    ...base,
    start: localParts(firstDate, time),
    recurrenceRule: recurrenceRule(reminder),
  }));
}

// The text of the .ics file: one event per time of day (one event for a one-time reminder).
function buildIcs(reminder, timeZone) {
  const events = eventsFor(reminder, timeZone);
  if (events.length === 0) throw new Error('This reminder has no dates to add to a calendar');

  const { error, value } = createEvents(events);
  if (error) throw error;
  return value;
}

// A safe download name from the title: "Vitamin D (2000 IU)" -> "vitamin-d-2000-iu.ics".
function icsFileName(title) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'reminder'}.ics`;
}

module.exports = { buildIcs, icsFileName };
