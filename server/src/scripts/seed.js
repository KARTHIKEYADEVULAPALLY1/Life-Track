const { DateTime } = require('luxon');

const { connectDb, disconnectDb } = require('../config/db');
const { loadEnv } = require('../config/env');
const AttendanceRecord = require('../models/AttendanceRecord');
const Exam = require('../models/Exam');
const Habit = require('../models/Habit');
const HabitLog = require('../models/HabitLog');
const Holiday = require('../models/Holiday');
const Reminder = require('../models/Reminder');
const ReminderEvent = require('../models/ReminderEvent');
const Subject = require('../models/Subject');
const TimetableSlot = require('../models/TimetableSlot');
const User = require('../models/User');
const attendanceService = require('../services/attendanceService');
const authService = require('../services/authService');
const examService = require('../services/examService');
const habitService = require('../services/habitService');
const holidayService = require('../services/holidayService');
const reminderService = require('../services/reminderService');
const subjectService = require('../services/subjectService');
const timetableService = require('../services/timetableService');
const userService = require('../services/userService');
const { addDays, todayInTimeZone, weekdayOf } = require('../utils/dates');
const hideCredentials = require('../utils/hideCredentials');
const { suggestTimes } = require('../utils/mealTimes');

// The demo user for screenshots (docs/DATABASE.md section 7). All data is invented.
// Running it deletes and recreates only this user's data. Dates are worked out from the
// day it runs, so the screens always look current.

const DEMO_EMAIL = 'demo@lifetrack.test';
const DEMO_NAME = 'Demo Student';
const TIME_ZONE = 'Asia/Kolkata';
const MEAL_TIMES = { breakfast: '08:00', lunch: '13:00', dinner: '20:00' };
const PROFILES = ['student', 'medicine', 'skinHair', 'fitness'];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const WEEKS_OF_ATTENDANCE = 3;
const SHORTEST_PASSWORD = 8;
const LONGEST_PASSWORD = 72;

// Monday to Friday, two or three classes a day (0 = Sunday).
const TIMETABLE = [
  { dayOfWeek: 1, subject: 'Maths', startTime: '09:00', endTime: '10:00' },
  { dayOfWeek: 1, subject: 'Physics', startTime: '10:15', endTime: '11:15' },
  { dayOfWeek: 2, subject: 'Programming', startTime: '09:00', endTime: '10:30' },
  { dayOfWeek: 2, subject: 'Maths', startTime: '11:00', endTime: '12:00' },
  { dayOfWeek: 3, subject: 'Physics', startTime: '09:00', endTime: '10:00' },
  { dayOfWeek: 3, subject: 'Programming', startTime: '10:15', endTime: '11:15' },
  { dayOfWeek: 3, subject: 'Maths', startTime: '11:30', endTime: '12:30' },
  { dayOfWeek: 4, subject: 'Maths', startTime: '09:00', endTime: '10:00' },
  { dayOfWeek: 4, subject: 'Physics', startTime: '10:15', endTime: '11:15' },
  { dayOfWeek: 5, subject: 'Programming', startTime: '09:00', endTime: '10:30' },
  { dayOfWeek: 5, subject: 'Physics', startTime: '11:00', endTime: '12:00' },
];
const SUBJECT_NAMES = ['Maths', 'Physics', 'Programming'];

// Walk, from yesterday backwards. 0 means nothing was logged that day.
const WALK_COUNTS = [3, 1.5, 3, 0, 2, 3, 1];

function refuseInProduction() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The seed script will not run when NODE_ENV is production');
  }
}

// The password comes from the environment and is never printed or stored in the code.
function readDemoPassword() {
  const password = process.env.SEED_DEMO_PASSWORD;
  if (!password || password.startsWith('replace-')) {
    throw new Error('SEED_DEMO_PASSWORD is missing or still holds the example placeholder');
  }
  if (password.length < SHORTEST_PASSWORD || password.length > LONGEST_PASSWORD) {
    throw new Error(
      `SEED_DEMO_PASSWORD must be ${SHORTEST_PASSWORD} to ${LONGEST_PASSWORD} characters`,
    );
  }
  return password;
}

// Removes the demo user and everything that belongs to them, and nobody else's data.
async function deleteDemoData() {
  const demoUser = await User.findOne({ email: DEMO_EMAIL });
  if (!demoUser) return;

  const owned = { user: demoUser._id };
  await Promise.all(
    [
      AttendanceRecord,
      Exam,
      Habit,
      HabitLog,
      Holiday,
      Reminder,
      ReminderEvent,
      Subject,
      TimetableSlot,
    ].map((model) => model.deleteMany(owned)),
  );
  await User.deleteOne({ _id: demoUser._id });
}

// Registers the user, then onboards them, which creates the presets of all four profiles.
async function createDemoUser(password) {
  const registered = await authService.registerUser({
    name: DEMO_NAME,
    email: DEMO_EMAIL,
    password,
    timeZone: TIME_ZONE,
    isAdult: true,
  });
  const { user } = await userService.completeOnboarding(registered, {
    mealTimes: MEAL_TIMES,
    profiles: PROFILES,
  });
  return user;
}

// Water met for the last 6 days and part done today (a streak and a part-filled bar);
// Walk mixed.
async function seedHabitLogs(user, today) {
  const { habits } = await habitService.listHabits(user, {});
  const idOf = (name) => habits.find((habit) => habit.name === name).id;

  for (let daysAgo = 1; daysAgo <= 6; daysAgo += 1) {
    await habitService.setLogCount(user, idOf('Water'), addDays(today, -daysAgo), 8);
  }
  await habitService.setLogCount(user, idOf('Water'), today, 5);

  for (const [index, count] of WALK_COUNTS.entries()) {
    if (count > 0) {
      await habitService.setLogCount(user, idOf('Walk'), addDays(today, -(index + 1)), count);
    }
  }
  await habitService.setLogCount(user, idOf('Walk'), today, 1.2);
  return { habits: habits.length };
}

// The nearest Monday to Friday on or before a date.
function weekdayOnOrBefore(date) {
  let day = date;
  while (weekdayOf(day) === 0 || weekdayOf(day) === 6) day = addDays(day, -1);
  return day;
}

async function seedHolidays(user, today) {
  const single = weekdayOnOrBefore(addDays(today, -16));
  const range = { startDate: addDays(today, -10), endDate: addDays(today, -8) };
  await holidayService.createHoliday(user, { startDate: single, label: 'College foundation day' });
  await holidayService.createHoliday(user, { ...range, label: 'Mid-term break' });
  return [{ startDate: single, endDate: single }, range];
}

async function seedTimetable(user) {
  const subjectIds = new Map();
  for (const name of SUBJECT_NAMES) {
    const { subject } = await subjectService.createSubject(user, { name });
    subjectIds.set(name, subject.id);
  }
  const slots = [];
  for (const entry of TIMETABLE) {
    const { subject, ...times } = entry;
    const { slot } = await timetableService.createSlot(user, {
      ...times,
      subjectId: subjectIds.get(subject),
    });
    slots.push(slot);
  }
  return { subjectIds, slots };
}

// The classes of one subject in the last three weeks that were actually held (not on a holiday),
// oldest first.
function heldClasses(slots, subjectId, holidays, today) {
  const classes = [];
  for (let daysAgo = WEEKS_OF_ATTENDANCE * 7; daysAgo >= 1; daysAgo -= 1) {
    const date = addDays(today, -daysAgo);
    const isHoliday = holidays.some((day) => date >= day.startDate && date <= day.endDate);
    if (isHoliday) continue;
    slots
      .filter((slot) => slot.subjectId === subjectId && slot.dayOfWeek === weekdayOf(date))
      .forEach((slot) => classes.push({ slotId: slot.id, date }));
  }
  return classes;
}

// How many classes of each subject are missed, so the percentages come out as the doc says:
// Maths around 90%, Programming around 80%, Physics around 70% (below the 75% threshold).
const ABSENCES = {
  Maths: (total) => Math.max(1, Math.round(total * 0.1)),
  Programming: (total) => Math.max(1, Math.floor(total * 0.2)),
  Physics: (total) => Math.max(Math.round(total * 0.3), Math.floor(total / 4) + 1),
};

// The positions (0 is the oldest class) of the missed classes, spread evenly.
function absentPositions(total, absences) {
  const positions = new Set();
  for (let index = 0; index < absences; index += 1) {
    positions.add(Math.floor(((index + 1) * total) / (absences + 1)));
  }
  return positions;
}

async function seedAttendance(user, today, subjectIds, slots, holidays) {
  let records = 0;
  for (const name of SUBJECT_NAMES) {
    const classes = heldClasses(slots, subjectIds.get(name), holidays, today);
    const absent = absentPositions(classes.length, ABSENCES[name](classes.length));
    for (const [position, { slotId, date }] of classes.entries()) {
      // One Maths class was cancelled by the teacher.
      let status = absent.has(position) ? 'absent' : 'attended';
      if (name === 'Maths' && position === 1) status = 'cancelled';
      await attendanceService.markClass(user, { slotId, date, status });
      records += 1;
    }
  }
  return records;
}

async function seedExams(user, today, subjectIds) {
  await examService.createExam(user, {
    subjectId: subjectIds.get('Physics'),
    date: addDays(today, 5),
  });
  await examService.createExam(user, {
    subjectId: subjectIds.get('Maths'),
    date: addDays(today, 12),
  });
}

// A reminder is only held against the user from the day it was created, so every demo
// reminder is moved to three weeks ago. That is what lets an earlier occurrence today
// show as missed.
async function backdateReminders(user) {
  const threeWeeksAgo = new Date(Date.now() - WEEKS_OF_ATTENDANCE * 7 * 24 * 60 * 60 * 1000);
  await Reminder.updateMany(
    { user: user._id },
    { createdAt: threeWeeksAgo, updatedAt: threeWeeksAgo },
    // createdAt cannot normally be changed, so this asks for it explicitly.
    { timestamps: false, overwriteImmutable: true },
  );
}

async function seedReminders(user, today) {
  await reminderService.createReminder(user, {
    title: 'Paracetamol 500 mg',
    category: 'medicine',
    type: 'recurring',
    timesOfDay: suggestTimes(2, 'after', MEAL_TIMES),
    daysOfWeek: EVERY_DAY,
    startDate: today,
    medicine: { dose: '500 mg', tabletsPerIntake: 1, stockCount: 5, stockWarningDays: 3 },
  });
  const bookingAt = DateTime.fromISO(`${addDays(today, 3)}T10:00`, { zone: TIME_ZONE });
  await reminderService.createReminder(user, {
    title: 'Dentist appointment',
    category: 'booking',
    type: 'oneTime',
    oneTimeAt: bookingAt.toJSDate(),
  });
  await backdateReminders(user);
}

// Marks the occurrences already past today: most done, one skipped, and the last one
// left unmarked so it shows as missed. Which ones exist depends on the time of day.
async function markTodaysOccurrences(user, today) {
  const { occurrences } = await reminderService.listOccurrences(user, { date: today });
  const past = occurrences.filter((occurrence) => occurrence.status === 'missed');
  const marks = { done: 0, skipped: 0, missed: past.length > 0 ? 1 : 0 };

  for (const [index, occurrence] of past.slice(0, -1).entries()) {
    const status = index === 1 ? 'skipped' : 'done';
    await reminderService.setEvent(user, occurrence.reminderId, {
      scheduledAt: new Date(occurrence.scheduledAt),
      status,
    });
    marks[status] += 1;
  }
  return marks;
}

// Deletes and recreates the demo user's data. Returns counts only, never the password.
async function seedDemoData({ password }) {
  refuseInProduction();
  await deleteDemoData();

  const user = await createDemoUser(password);
  const today = todayInTimeZone(TIME_ZONE);

  const habits = await seedHabitLogs(user, today);
  const holidays = await seedHolidays(user, today);
  const { subjectIds, slots } = await seedTimetable(user);
  const attendanceRecords = await seedAttendance(user, today, subjectIds, slots, holidays);
  await seedExams(user, today, subjectIds);
  await seedReminders(user, today);
  const todaysMarks = await markTodaysOccurrences(user, today);

  return {
    email: DEMO_EMAIL,
    habits: habits.habits,
    subjects: subjectIds.size,
    classesInTimetable: slots.length,
    attendanceRecords,
    holidays: holidays.length,
    exams: 2,
    reminders: (await reminderService.listReminders(user, {})).reminders.length,
    todaysMarks,
  };
}

function printSummary(summary) {
  console.log(`Demo data created for ${summary.email}`);
  console.log(`  habits: ${summary.habits}, with logs for Water and Walk`);
  console.log(
    `  subjects: ${summary.subjects}, classes in the timetable: ${summary.classesInTimetable}`,
  );
  console.log(`  attendance records: ${summary.attendanceRecords}, holidays: ${summary.holidays}`);
  console.log(`  exams: ${summary.exams}, reminders: ${summary.reminders}`);
  const { done, skipped, missed } = summary.todaysMarks;
  console.log(`  today's reminders marked: ${done} done, ${skipped} skipped, ${missed} missed`);
  console.log('Log in with the password in SEED_DEMO_PASSWORD.');
}

async function main() {
  refuseInProduction();
  const password = readDemoPassword();
  const env = loadEnv();
  await connectDb(env.mongodbUri);
  try {
    printSummary(await seedDemoData({ password }));
  } finally {
    await disconnectDb();
  }
}

// Only when started from the command line: tests import seedDemoData instead.
if (require.main === module) {
  main().catch((error) => {
    // A database error can repeat the connection string, so credentials are hidden.
    console.error(`Seed failed: ${hideCredentials(error.message)}`);
    process.exit(1);
  });
}

module.exports = { seedDemoData, DEMO_EMAIL };
