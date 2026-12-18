const AttendanceRecord = require('../models/AttendanceRecord');
const Holiday = require('../models/Holiday');
const Subject = require('../models/Subject');
const TimetableSlot = require('../models/TimetableSlot');
const AppError = require('../utils/AppError');
const { countAttendance, simulate, summarise } = require('../utils/attendanceMath');
const { todayInTimeZone, weekdayOf } = require('../utils/dates');
const { findOwnedSubject } = require('./subjectService');
const { findOwnedSlot } = require('./timetableService');

// Today's classes, marking, statistics and the what-if planner. Every function takes the
// signed-in user's own document, and every query is filtered by that user.

const MARK_MESSAGES = {
  attended: 'Marked attended',
  absent: 'Marked absent',
  cancelled: 'Marked cancelled',
};

// The holiday that covers a date, or null.
function findHolidayOn(user, date) {
  return Holiday.findOne({ user: user._id, startDate: { $lte: date }, endDate: { $gte: date } });
}

// The classes for one day (default today) with their status. On a holiday there are none.
async function getDay(user, { date }) {
  const day = date || todayInTimeZone(user.timeZone);

  const holiday = await findHolidayOn(user, day);
  if (holiday) {
    return { date: day, holiday: { label: holiday.label }, classes: [] };
  }

  const slots = await TimetableSlot.find({ user: user._id, dayOfWeek: weekdayOf(day) }).sort({
    startTime: 1,
  });
  const subjects = await Subject.find({ user: user._id }).select('name').lean();
  const records = await AttendanceRecord.find({ user: user._id, date: day })
    .select('slot status')
    .lean();
  const names = new Map(subjects.map((subject) => [String(subject._id), subject.name]));
  const statuses = new Map(records.map((record) => [String(record.slot), record.status]));

  const classes = slots.map((slot) => ({
    slotId: String(slot._id),
    subjectId: String(slot.subject),
    subjectName: names.get(String(slot.subject)),
    startTime: slot.startTime,
    endTime: slot.endTime,
    status: statuses.get(String(slot._id)) || null,
  }));
  return { date: day, holiday: null, classes };
}

// Saves a record in one database step. Two identical requests at the same moment can both
// try to create it; the loser hits the unique index and repeats, which now updates.
async function saveRecord(user, slot, date, status) {
  const attempt = () =>
    AttendanceRecord.findOneAndUpdate(
      { slot: slot._id, date },
      { $set: { user: user._id, subject: slot.subject, status } },
      { upsert: true, returnDocument: 'after' },
    );
  try {
    return await attempt();
  } catch (error) {
    if (error.code !== 11000) throw error;
    return attempt();
  }
}

// The one-tap action: sets the status of one class on one date, or clears it (status null).
// Sending the same request twice leaves the same result.
async function markClass(user, { slotId, date, status }) {
  const slot = await findOwnedSlot(user, slotId);

  // "YYYY-MM-DD" strings compare correctly as text.
  if (date > todayInTimeZone(user.timeZone)) {
    throw new AppError(400, 'Please check the highlighted fields', {
      date: 'The date cannot be in the future',
    });
  }
  if (weekdayOf(date) !== slot.dayOfWeek) {
    throw new AppError(422, 'That class is not held on that day of the week');
  }
  if (await findHolidayOn(user, date)) {
    throw new AppError(422, 'That day is a holiday');
  }

  if (status === null) {
    await AttendanceRecord.deleteOne({ user: user._id, slot: slot._id, date });
    return {
      data: { slotId: String(slot._id), subjectId: String(slot.subject), date, status: null },
      message: 'Mark cleared',
    };
  }
  await saveRecord(user, slot, date, status);
  return {
    data: { slotId: String(slot._id), subjectId: String(slot.subject), date, status },
    message: MARK_MESSAGES[status],
  };
}

// Overall and per-subject figures, from the records that are not on a holiday.
async function getStats(user) {
  const threshold = user.attendanceThreshold;
  const [subjects, records, holidays] = await Promise.all([
    Subject.find({ user: user._id }).sort({ _id: 1 }).select('name').lean(),
    AttendanceRecord.find({ user: user._id }).select('subject date status').lean(),
    Holiday.find({ user: user._id }).select('startDate endDate').lean(),
  ]);

  return {
    threshold,
    overall: summarise(countAttendance(records, holidays), threshold),
    subjects: subjects.map((subject) => {
      const own = records.filter((record) => String(record.subject) === String(subject._id));
      return {
        subjectId: String(subject._id),
        subjectName: subject.name,
        ...summarise(countAttendance(own, holidays), threshold),
      };
    }),
  };
}

// The what-if planner: the percentage if the next "skip" classes of a subject are skipped.
// Changes nothing.
async function simulateSkips(user, { subjectId, skip }) {
  const subject = await findOwnedSubject(user, subjectId);
  const threshold = user.attendanceThreshold;
  const [records, holidays] = await Promise.all([
    AttendanceRecord.find({ user: user._id, subject: subject._id }).select('date status').lean(),
    Holiday.find({ user: user._id }).select('startDate endDate').lean(),
  ]);

  const result = simulate(countAttendance(records, holidays), skip, threshold);
  return { subjectId: String(subject._id), skip, ...result, threshold };
}

module.exports = { getDay, markClass, getStats, simulateSkips };
