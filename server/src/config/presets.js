// The profiles a user can switch on, and the starter habits and reminders each one adds
// (PRD FR1.4, docs/DATABASE.md section 7). Presets are created the first time a profile
// is switched on. After that they are ordinary documents the user can edit or delete.

const PROFILE_NAMES = ['student', 'medicine', 'skinHair', 'fitness'];

// Days of the week are numbers 0-6, where 0 is Sunday.
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const WEDNESDAY_AND_SUNDAY = [0, 3];
const MONDAY_TO_SATURDAY = [1, 2, 3, 4, 5, 6];

const PRESETS = {
  // Switches on the Attendance module. Nothing to create.
  student: { habits: [], reminders: [] },

  // Switches on medicine reminders and Upload Prescription. Nothing to create.
  medicine: { habits: [], reminders: [] },

  skinHair: {
    habits: [{ name: 'Face wash', unit: 'times', dailyTarget: 2 }],
    reminders: [
      {
        title: 'Skincare routine',
        category: 'skincare',
        timesOfDay: ['21:30'],
        daysOfWeek: EVERY_DAY,
      },
      {
        title: 'Hair care',
        category: 'haircare',
        timesOfDay: ['09:00'],
        daysOfWeek: WEDNESDAY_AND_SUNDAY,
      },
    ],
  },

  fitness: {
    habits: [
      { name: 'Water', unit: 'glasses', dailyTarget: 8 },
      { name: 'Walk', unit: 'km', dailyTarget: 3 },
    ],
    reminders: [
      { title: 'Gym', category: 'gym', timesOfDay: ['18:00'], daysOfWeek: MONDAY_TO_SATURDAY },
    ],
  },
};

module.exports = { PROFILE_NAMES, PRESETS };
