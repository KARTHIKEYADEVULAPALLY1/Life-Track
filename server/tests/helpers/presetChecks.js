// The profile presets from DATABASE.md section 7, written out by hand.
// The tests compare the database with these, not with the server's own constants,
// so a mistake in the server's preset list is caught.

const Habit = require('../../src/models/Habit');
const Reminder = require('../../src/models/Reminder');

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const MONDAY_TO_SATURDAY = [1, 2, 3, 4, 5, 6];
const SUNDAY_AND_WEDNESDAY = [0, 3];

// Each list is in alphabetical order, the order storedHabits and storedReminders return.
const FITNESS_HABITS = [
  { name: 'Walk', unit: 'km', dailyTarget: 3, active: true },
  { name: 'Water', unit: 'glasses', dailyTarget: 8, active: true },
];

const FITNESS_REMINDERS = [
  {
    title: 'Gym',
    category: 'gym',
    type: 'recurring',
    daysOfWeek: MONDAY_TO_SATURDAY,
    timesOfDay: ['18:00'],
  },
];

const SKIN_HAIR_HABITS = [{ name: 'Face wash', unit: 'times', dailyTarget: 2, active: true }];

const SKIN_HAIR_REMINDERS = [
  {
    title: 'Hair care',
    category: 'haircare',
    type: 'recurring',
    daysOfWeek: SUNDAY_AND_WEDNESDAY,
    timesOfDay: ['09:00'],
  },
  {
    title: 'Skincare routine',
    category: 'skincare',
    type: 'recurring',
    daysOfWeek: EVERY_DAY,
    timesOfDay: ['21:30'],
  },
];

function compareText(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

// One user's habits straight from the database, reduced to the preset fields, sorted by name.
async function storedHabits(userId) {
  const habits = await Habit.find({ user: userId }).lean();
  return habits
    .map((habit) => ({
      name: habit.name,
      unit: habit.unit,
      dailyTarget: habit.dailyTarget,
      active: habit.active,
    }))
    .sort((a, b) => compareText(a.name, b.name));
}

// One user's reminders straight from the database, reduced to the preset fields, sorted by title.
async function storedReminders(userId) {
  const reminders = await Reminder.find({ user: userId }).lean();
  return reminders
    .map((reminder) => ({
      title: reminder.title,
      category: reminder.category,
      type: reminder.type,
      // The stored order of the days does not matter, so compare them sorted.
      daysOfWeek: [...reminder.daysOfWeek].sort((a, b) => a - b),
      timesOfDay: reminder.timesOfDay,
    }))
    .sort((a, b) => compareText(a.title, b.title));
}

module.exports = {
  FITNESS_HABITS,
  FITNESS_REMINDERS,
  SKIN_HAIR_HABITS,
  SKIN_HAIR_REMINDERS,
  storedHabits,
  storedReminders,
};
