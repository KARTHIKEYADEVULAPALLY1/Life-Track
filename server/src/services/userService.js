const Habit = require('../models/Habit');
const Reminder = require('../models/Reminder');
const User = require('../models/User');
const { PRESETS } = require('../config/presets');
const AppError = require('../utils/AppError');
const { todayInTimeZone } = require('../utils/dates');

// Onboarding and settings. Every function takes the signed-in user's own document.

function buildPresetHabits(user, profile) {
  return PRESETS[profile].habits.map((habit) => ({ ...habit, user: user._id }));
}

// Preset reminders repeat every week, starting today where the user is.
function buildPresetReminders(user, profile) {
  const startDate = todayInTimeZone(user.timeZone);
  return PRESETS[profile].reminders.map((reminder) => ({
    ...reminder,
    user: user._id,
    type: 'recurring',
    startDate,
  }));
}

// Records in the database that this profile's presets are taken, and says whether
// this call was the one that recorded it. The check and the write are one database
// step, so two requests arriving together cannot both get "true".
async function claimPresets(user, profile) {
  const result = await User.updateOne(
    { _id: user._id, presetsApplied: { $ne: profile } },
    { $addToSet: { presetsApplied: profile } },
  );
  return result.modifiedCount === 1;
}

// Creates the starter habits and reminders for each profile that is switched on
// and has not had them yet. Remembering the profile in presetsApplied means that
// switching it off and on again never creates them a second time.
// The profile is claimed before anything is created: if a later step fails, the
// presets are missing (the user can add them by hand) and never duplicated.
async function applyNewPresets(user) {
  const created = { habits: 0, reminders: 0 };

  for (const profile of user.profiles) {
    if (await claimPresets(user, profile)) {
      const habits = await Habit.create(buildPresetHabits(user, profile));
      const reminders = await Reminder.create(buildPresetReminders(user, profile));
      created.habits += habits.length;
      created.reminders += reminders.length;
    }
  }
  return created;
}

// Marks onboarding as done in one database step, and says whether this call did it.
// A second request, even one sent at the same moment, gets "false".
async function claimOnboarding(user) {
  const result = await User.updateOne(
    { _id: user._id, onboardingCompleted: false },
    { onboardingCompleted: true },
  );
  return result.modifiedCount === 1;
}

async function completeOnboarding(user, { mealTimes, profiles }) {
  if (!(await claimOnboarding(user))) {
    throw new AppError(409, 'Onboarding is already completed');
  }

  user.onboardingCompleted = true;
  user.mealTimes = mealTimes;
  user.profiles = profiles;
  await user.save();
  const created = await applyNewPresets(user);
  return { user, created };
}

const SETTINGS_FIELDS = ['name', 'mealTimes', 'profiles', 'attendanceThreshold', 'timeZone'];

// Changes only the settings that were sent. Email and password cannot be changed.
async function updateSettings(user, changes) {
  for (const field of SETTINGS_FIELDS) {
    if (changes[field] !== undefined) {
      user[field] = changes[field];
    }
  }
  await user.save();
  await applyNewPresets(user);
  return user;
}

module.exports = { completeOnboarding, updateSettings };
