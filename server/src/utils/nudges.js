// Today's nudges. Pure rules, no AI (docs/API.md section 11, PRD FR5.2).
// Returned in priority order: overdue reminder, low stock, attendance below buffer,
// habit behind pace. The client shows the first three.

// Habit pace is measured over a fixed window of the day, 07:00 to 22:00.
const WINDOW_START = 7 * 60;
const WINDOW_END = 22 * 60;
const WINDOW_MINUTES = WINDOW_END - WINDOW_START;

function nudge(type, message, targetId) {
  return { type, message, targetId };
}

// An occurrence earlier today with no mark. occurrences: [{ reminderId, title, localTime, status }].
function reminderOverdueNudges(occurrences) {
  return occurrences
    .filter((occurrence) => occurrence.status === 'missed')
    .map((occurrence) =>
      nudge(
        'reminderOverdue',
        `${occurrence.title} was due at ${occurrence.localTime}`,
        occurrence.reminderId,
      ),
    );
}

// A medicine reminder whose days left are at or below its warning days.
// reminders: [{ id, title, stock }], where stock is null or { low, daysLeft }.
function stockLowNudges(reminders) {
  return reminders
    .filter((reminder) => reminder.stock && reminder.stock.low)
    .map((reminder) => {
      const days = reminder.stock.daysLeft;
      const unit = days === 1 ? 'day' : 'days';
      return nudge('stockLow', `${reminder.title}: ${days} ${unit} of tablets left`, reminder.id);
    });
}

// A subject below the threshold plus the 3 point buffer. subjects: [{ subjectId, subjectName,
// percentage, belowBuffer }], as the attendance statistics return them.
function attendanceLowNudges(subjects) {
  return subjects
    .filter((subject) => subject.belowBuffer)
    .map((subject) =>
      nudge(
        'attendanceLow',
        `${subject.subjectName} is at ${subject.percentage}%`,
        subject.subjectId,
      ),
    );
}

// Whole minutes of the pace window that have passed, from 0 (before 07:00) to 900 (after 22:00).
function minutesIntoWindow(minutesOfDay) {
  return Math.min(WINDOW_MINUTES, Math.max(0, minutesOfDay - WINDOW_START));
}

// A habit whose count is at least one whole unit below target x the share of the window
// that has passed. Compared in minutes, not shares, so there is no rounding.
// habits: [{ id, name, unit, dailyTarget, count }].
function habitBehindNudges(habits, minutesOfDay) {
  const elapsed = minutesIntoWindow(minutesOfDay);
  return habits
    .map((habit) => ({
      habit,
      behindBy: Math.floor(
        (habit.dailyTarget * elapsed - habit.count * WINDOW_MINUTES) / WINDOW_MINUTES,
      ),
    }))
    .filter(({ behindBy }) => behindBy >= 1)
    .map(({ habit, behindBy }) =>
      nudge('habitBehind', `${habit.name}: ${behindBy} ${habit.unit} behind`, habit.id),
    );
}

// minutesOfDay: minutes since local midnight, for example 13:30 is 810.
function buildNudges({ occurrences, reminders, subjects, habits, minutesOfDay }) {
  return [
    ...reminderOverdueNudges(occurrences),
    ...stockLowNudges(reminders),
    ...attendanceLowNudges(subjects),
    ...habitBehindNudges(habits, minutesOfDay),
  ];
}

module.exports = { buildNudges };
