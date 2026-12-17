const mongoose = require('mongoose');

const { isValidTimeOfDay } = require('../utils/dates');

// A reminder: either recurring (times of day on chosen weekdays) or one-time.
// Fields and rules follow docs/DATABASE.md section 3 (Reminder).

const CATEGORIES = ['medicine', 'skincare', 'haircare', 'gym', 'booking', 'other'];
const TYPES = ['recurring', 'oneTime'];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function hasNoDuplicates(values) {
  return new Set(values).size === values.length;
}

function isDateString(value) {
  return value === null || DATE_PATTERN.test(value);
}

function isRecurring(reminder) {
  return reminder.type === 'recurring';
}

// A recurring reminder needs 1 to 6 different times; a one-time reminder has none.
function areTimesOfDayValid(times) {
  if (!isRecurring(this)) return times.length === 0;
  return (
    times.length >= 1 &&
    times.length <= 6 &&
    times.every(isValidTimeOfDay) &&
    hasNoDuplicates(times)
  );
}

// A recurring reminder needs 1 to 7 different weekdays (0 = Sunday); a one-time reminder has none.
function areDaysOfWeekValid(days) {
  if (!isRecurring(this)) return days.length === 0;
  const allAreWeekdays = days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6);
  return days.length >= 1 && days.length <= 7 && allAreWeekdays && hasNoDuplicates(days);
}

// "YYYY-MM-DD" strings compare correctly as text.
function isEndDateValid(endDate) {
  return endDate === null || (isDateString(endDate) && endDate >= this.startDate);
}

const medicineSchema = new mongoose.Schema(
  {
    dose: { type: String, trim: true, maxlength: 40 },
    tabletsPerIntake: { type: Number, default: 1, min: 0.25, max: 20 },
    // The count the user last entered. null means stock is not tracked.
    stockCount: { type: Number, default: null, min: 0, max: 10000 },
    stockSetAt: { type: Date, default: null },
    stockWarningDays: {
      type: Number,
      default: 3,
      min: 1,
      max: 30,
      validate: { validator: Number.isInteger, message: 'Must be a whole number' },
    },
  },
  { _id: false },
);

const reminderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    category: { type: String, required: true, enum: CATEGORIES },
    type: { type: String, required: true, enum: TYPES },
    timesOfDay: {
      type: [String],
      default: [],
      validate: { validator: areTimesOfDayValid, message: 'Give 1 to 6 different HH:mm times' },
    },
    daysOfWeek: {
      type: [Number],
      default: [],
      validate: { validator: areDaysOfWeekValid, message: 'Give 1 to 7 different weekdays' },
    },
    startDate: {
      type: String,
      default: null,
      required: [
        function startDateIsNeeded() {
          return isRecurring(this);
        },
        'A recurring reminder needs a start date',
      ],
      validate: { validator: isDateString, message: 'Dates must be YYYY-MM-DD' },
    },
    endDate: {
      type: String,
      default: null,
      validate: { validator: isEndDateValid, message: 'The end date cannot be before the start' },
    },
    oneTimeAt: {
      type: Date,
      default: null,
      required: [
        function oneTimeAtIsNeeded() {
          return !isRecurring(this);
        },
        'A one-time reminder needs a date and time',
      ],
    },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
    medicine: {
      type: medicineSchema,
      default: null,
      // Needed for medicine reminders, and allowed only for them.
      required: [
        function medicineIsNeeded() {
          return this.category === 'medicine';
        },
        'A medicine reminder needs its medicine details',
      ],
      validate: {
        validator(value) {
          return value === null || this.category === 'medicine';
        },
        message: 'Medicine details belong to medicine reminders only',
      },
    },
  },
  { timestamps: true },
);

// Times are stored sorted so lists and occurrences come out in order.
reminderSchema.pre('validate', function sortTimesOfDay() {
  this.timesOfDay.sort();
});

// Serves: list a user's reminders, optionally by category.
reminderSchema.index({ user: 1, category: 1 });

module.exports = mongoose.model('Reminder', reminderSchema);
