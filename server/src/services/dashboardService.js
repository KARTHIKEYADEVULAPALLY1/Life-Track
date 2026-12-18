const attendanceService = require('./attendanceService');
const examService = require('./examService');
const habitService = require('./habitService');
const reminderService = require('./reminderService');
const { daysBetween, minutesOfDayInTimeZone, todayInTimeZone } = require('../utils/dates');
const { buildNudges } = require('../utils/nudges');

// The Today page in one call (docs/API.md section 11). It only combines what the habit,
// reminder, attendance and exam services already return; it has no rules of its own.

// What the Student profile adds. A user without it gets these empty values.
const NO_STUDENT_DATA = { holiday: null, classes: [], subjects: [], exams: [] };

async function loadStudentData(user, today) {
  const [day, stats, examData] = await Promise.all([
    attendanceService.getDay(user, { date: today }),
    attendanceService.getStats(user),
    examService.listExams(user, {}),
  ]);
  return {
    holiday: day.holiday,
    classes: day.classes,
    subjects: stats.subjects,
    exams: examData.exams,
  };
}

function examCountdown(exam) {
  return {
    kind: 'exam',
    id: exam.id,
    title: `${exam.subjectName} exam`,
    date: exam.date,
    daysLeft: exam.daysLeft,
  };
}

// A one-time reminder that has not happened yet. Its date is the local date where the user is.
function reminderCountdown(reminder, today, timeZone) {
  const date = todayInTimeZone(timeZone, new Date(reminder.oneTimeAt));
  return {
    kind: 'reminder',
    id: reminder.id,
    title: reminder.title,
    date,
    daysLeft: daysBetween(today, date),
  };
}

// Upcoming exams and one-time reminders, nearest first. The sort keeps the order of
// equal dates, so an exam comes before a reminder on the same day.
function buildCountdowns(exams, reminders, today, now, timeZone) {
  const upcomingReminders = reminders.filter(
    (reminder) => reminder.type === 'oneTime' && new Date(reminder.oneTimeAt) > now,
  );
  return [
    ...exams.map(examCountdown),
    ...upcomingReminders.map((reminder) => reminderCountdown(reminder, today, timeZone)),
  ].sort((first, second) => first.date.localeCompare(second.date));
}

async function getToday(user) {
  const now = new Date();
  const today = todayInTimeZone(user.timeZone, now);
  const isStudent = user.profiles.includes('student');

  const [habitData, occurrenceData, reminderData, student] = await Promise.all([
    habitService.listHabits(user, { date: today }),
    reminderService.listOccurrences(user, { date: today }),
    reminderService.listReminders(user, {}),
    isStudent ? loadStudentData(user, today) : NO_STUDENT_DATA,
  ]);

  return {
    date: today,
    habits: habitData.habits,
    holiday: student.holiday,
    classes: student.classes,
    reminders: occurrenceData.occurrences,
    countdowns: buildCountdowns(student.exams, reminderData.reminders, today, now, user.timeZone),
    nudges: buildNudges({
      occurrences: occurrenceData.occurrences,
      reminders: reminderData.reminders,
      subjects: student.subjects,
      habits: habitData.habits,
      minutesOfDay: minutesOfDayInTimeZone(user.timeZone, now),
    }),
  };
}

module.exports = { getToday };
