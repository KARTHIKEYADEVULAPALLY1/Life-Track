const mongoose = require('mongoose');

const { PROFILE_NAMES } = require('../config/presets');
const { isValidTimeZone, isValidTimeOfDay, areMealTimesInOrder } = require('../utils/dates');

// One account. Fields and rules follow docs/DATABASE.md section 3 (User).

function mealTime(defaultValue) {
  return {
    type: String,
    default: defaultValue,
    validate: { validator: isValidTimeOfDay, message: 'Meal times must be HH:mm' },
  };
}

function hasNoDuplicates(values) {
  return new Set(values).size === values.length;
}

const profileList = {
  type: [{ type: String, enum: PROFILE_NAMES }],
  default: [],
  validate: { validator: hasNoDuplicates, message: 'A profile can be listed only once' },
};

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      unique: true,
    },
    // select: false keeps the hash out of every query unless it is asked for by name.
    passwordHash: { type: String, required: true, select: false },
    timeZone: {
      type: String,
      required: true,
      validate: { validator: isValidTimeZone, message: 'Unknown time zone' },
    },
    mealTimes: {
      type: {
        breakfast: mealTime('08:00'),
        lunch: mealTime('13:00'),
        dinner: mealTime('20:00'),
      },
      default: () => ({}),
      validate: {
        validator: areMealTimesInOrder,
        message: 'Meal times must be in the order breakfast, lunch, dinner',
      },
      _id: false,
    },
    profiles: profileList,
    // Profiles whose presets were already created, so they are added only once.
    presetsApplied: profileList,
    attendanceThreshold: {
      type: Number,
      default: 75,
      min: 1,
      max: 100,
      validate: { validator: Number.isInteger, message: 'Must be a whole number' },
    },
    onboardingCompleted: { type: Boolean, default: false },
    // The answer to "Are you 18 or older?". Only prescription reading depends on it.
    isAdult: { type: Boolean, required: true },
    // Set by the server at registration. No date of birth is stored.
    ageAnsweredAt: { type: Date, required: true },
  },
  // versionKey false: Mongoose normally refuses a save when another save changed a
  // list (profiles) in between. For settings the later save should simply win.
  { timestamps: true, versionKey: false },
);

module.exports = mongoose.model('User', userSchema);
