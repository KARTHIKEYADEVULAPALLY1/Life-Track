const Habit = require('../models/Habit');
const HabitLog = require('../models/HabitLog');
const AppError = require('../utils/AppError');
const { todayInTimeZone } = require('../utils/dates');
const { calculateStreak } = require('../utils/streak');

// Habits and their daily logs. Every function takes the signed-in user's own
// document, and every query is filtered by that user.

const MAX_COUNT = 100000;

// A habit that does not exist and a habit owned by someone else look the same: 404.
async function findOwnedHabit(user, habitId) {
  const habit = await Habit.findOne({ _id: habitId, user: user._id });
  if (!habit) {
    throw new AppError(404, 'Habit not found');
  }
  return habit;
}

function rejectFutureDate(date, today) {
  // "YYYY-MM-DD" strings compare correctly as text.
  if (date > today) {
    throw new AppError(400, 'Please check the highlighted fields', {
      date: 'The date cannot be in the future',
    });
  }
}

// The habit as the API returns it, with the day's count and the current streak.
// logs: this habit's logs up to and including "date".
function toHabitView(habit, logs, date) {
  const dayLog = logs.find((log) => log.date === date);
  const count = dayLog ? dayLog.count : 0;
  return {
    id: habit.id,
    name: habit.name,
    unit: habit.unit,
    dailyTarget: habit.dailyTarget,
    active: habit.active,
    count,
    targetMet: count >= habit.dailyTarget,
    streak: calculateStreak(logs, habit.dailyTarget, date),
  };
}

function findLogsUpTo(habitIds, date) {
  return HabitLog.find({ habit: { $in: habitIds }, date: { $lte: date } })
    .select('habit date count')
    .lean();
}

async function listHabits(user, { date, includeInactive = false }) {
  const today = todayInTimeZone(user.timeZone);
  const day = date || today;
  rejectFutureDate(day, today);

  const filter = includeInactive ? { user: user._id } : { user: user._id, active: true };
  const habits = await Habit.find(filter).sort({ createdAt: 1 });
  const logs = await findLogsUpTo(
    habits.map((habit) => habit._id),
    day,
  );

  const views = habits.map((habit) => {
    const habitLogs = logs.filter((log) => String(log.habit) === habit.id);
    return toHabitView(habit, habitLogs, day);
  });
  return { date: day, habits: views };
}

async function createHabit(user, { name, unit, dailyTarget }) {
  const habit = await Habit.create({ user: user._id, name, unit, dailyTarget });
  return toHabitView(habit, [], todayInTimeZone(user.timeZone));
}

const HABIT_FIELDS = ['name', 'unit', 'dailyTarget', 'active'];

// Changes only the fields that were sent.
async function updateHabit(user, habitId, changes) {
  const habit = await findOwnedHabit(user, habitId);
  for (const field of HABIT_FIELDS) {
    if (changes[field] !== undefined) {
      habit[field] = changes[field];
    }
  }
  await habit.save();

  const today = todayInTimeZone(user.timeZone);
  const logs = await findLogsUpTo([habit._id], today);
  return toHabitView(habit, logs, today);
}

// Deletes the habit and every log of it. The logs go first, so a failure half way
// leaves a habit that can simply be deleted again.
async function deleteHabit(user, habitId) {
  const habit = await findOwnedHabit(user, habitId);
  await HabitLog.deleteMany({ habit: habit._id });
  await habit.deleteOne();
}

// The answer to a log request: the day's count and the streak as of today.
async function toLogResult(user, habit, date, count) {
  const today = todayInTimeZone(user.timeZone);
  const logs = await findLogsUpTo([habit._id], today);
  return {
    habitId: habit.id,
    date,
    count,
    dailyTarget: habit.dailyTarget,
    targetMet: count >= habit.dailyTarget,
    streak: calculateStreak(logs, habit.dailyTarget, today),
  };
}

// The one-tap action: adds delta to today's count, creating the log if it is missing.
// This is a single database step, so two quick taps both count, and the count is
// kept between 0 and MAX_COUNT inside that same step.
async function addToLog(user, habitId, delta) {
  const habit = await findOwnedHabit(user, habitId);
  const date = todayInTimeZone(user.timeZone);

  const log = await HabitLog.findOneAndUpdate(
    { habit: habit._id, date },
    [
      {
        $set: {
          user: habit.user,
          count: {
            $min: [MAX_COUNT, { $max: [0, { $add: [{ $ifNull: ['$count', 0] }, delta] }] }],
          },
        },
      },
    ],
    // Mongoose 9 asks for updatePipeline when the update is a list of stages.
    { upsert: true, returnDocument: 'after', updatePipeline: true },
  );
  return toLogResult(user, habit, date, log.count);
}

// Correction: sets the exact count for a day (today or earlier).
async function setLogCount(user, habitId, date, count) {
  const habit = await findOwnedHabit(user, habitId);
  rejectFutureDate(date, todayInTimeZone(user.timeZone));

  const log = await HabitLog.findOneAndUpdate(
    { habit: habit._id, date },
    { $set: { count }, $setOnInsert: { user: habit.user } },
    { upsert: true, returnDocument: 'after' },
  );
  return toLogResult(user, habit, date, log.count);
}

module.exports = { listHabits, createHabit, updateHabit, deleteHabit, addToLog, setLogCount };
