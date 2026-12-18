const { body, param, query } = require('express-validator');
const { DateTime } = require('luxon');

const { isValidDateString, isValidTimeOfDay } = require('../utils/dates');

// Rules for docs/API.md section 5. Each message is shown next to its field.

const CATEGORIES = ['medicine', 'skincare', 'haircare', 'gym', 'booking', 'other'];
const TYPES = ['recurring', 'oneTime'];
const EVENT_STATUSES = ['done', 'skipped', 'pending'];

const TITLE_MESSAGE = 'Enter a title of 1 to 80 characters';
const CATEGORY_MESSAGE = 'Choose a category';
const TYPE_MESSAGE = 'Choose recurring or one-time';
const TIMES_MESSAGE = 'Add 1 to 6 different times, for example 08:30';
const DAYS_MESSAGE = 'Choose 1 to 7 different days of the week';
const DATE_MESSAGE = 'Enter a real date as YYYY-MM-DD';
const END_DATE_MESSAGE = 'Enter a real date that is not before the start date';
const MOMENT_MESSAGE = 'Enter a date and time';
const NOTES_MESSAGE = 'Notes can be up to 500 characters';
const MEDICINE_NEEDED_MESSAGE = 'Add the medicine details';
const MEDICINE_NOT_ALLOWED_MESSAGE = 'Medicine details are only for medicine reminders';
const DOSE_MESSAGE = 'The dose can be up to 40 characters';
const TABLETS_MESSAGE = 'Enter a number from 0.25 to 20';
const STOCK_MESSAGE = 'Enter a number from 0 to 10000';
const WARNING_MESSAGE = 'Enter a whole number of days from 1 to 30';

function isNumberBetween(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasNoDuplicates(values) {
  return new Set(values).size === values.length;
}

const isTimesOfDay = (value) =>
  Array.isArray(value) &&
  value.length >= 1 &&
  value.length <= 6 &&
  value.every(isValidTimeOfDay) &&
  hasNoDuplicates(value);

const isDaysOfWeek = (value) =>
  Array.isArray(value) &&
  value.length >= 1 &&
  value.length <= 7 &&
  value.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) &&
  hasNoDuplicates(value);

// An ISO moment must say its offset ("Z" or "+05:30"), so it is never read in server time.
const MOMENT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

function isIsoMoment(value) {
  return typeof value === 'string' && MOMENT_PATTERN.test(value) && DateTime.fromISO(value).isValid;
}

// null clears the end date. "YYYY-MM-DD" strings compare correctly as text.
function isEndDate(value, { req }) {
  if (value === null) return true;
  if (!isValidDateString(value)) return false;
  const start = req.body.startDate;
  return !isValidDateString(start) || value >= start;
}

const isRecurring = (_value, { req }) => req.body.type === 'recurring';
const isOneTime = (_value, { req }) => req.body.type === 'oneTime';

const idRule = param('id').isMongoId().withMessage('That is not a valid reminder id');

function titleRule() {
  return body('title')
    .isString()
    .withMessage(TITLE_MESSAGE)
    .bail()
    .trim()
    .isLength({ min: 1, max: 80 })
    .withMessage(TITLE_MESSAGE);
}

const notesRule = body('notes')
  .optional()
  .isString()
  .withMessage(NOTES_MESSAGE)
  .bail()
  .trim()
  .isLength({ max: 500 })
  .withMessage(NOTES_MESSAGE);

// The fields inside "medicine". Each is checked only when it is sent.
const medicineFieldRules = [
  body('medicine.dose')
    .optional()
    .isString()
    .withMessage(DOSE_MESSAGE)
    .bail()
    .trim()
    .isLength({ max: 40 })
    .withMessage(DOSE_MESSAGE),
  body('medicine.tabletsPerIntake')
    .optional()
    .custom((value) => isNumberBetween(value, 0.25, 20))
    .withMessage(TABLETS_MESSAGE),
  body('medicine.stockCount')
    .optional()
    .custom((value) => value === null || isNumberBetween(value, 0, 10000))
    .withMessage(STOCK_MESSAGE),
  body('medicine.stockWarningDays')
    .optional()
    .custom((value) => Number.isInteger(value) && value >= 1 && value <= 30)
    .withMessage(WARNING_MESSAGE),
];

// Medicine details are required for the medicine category and rejected for the others.
const createMedicineRule = body('medicine').custom((value, { req }) => {
  if (req.body.category === 'medicine') {
    if (!isPlainObject(value)) throw new Error(MEDICINE_NEEDED_MESSAGE);
  } else if (value !== undefined && value !== null) {
    throw new Error(MEDICINE_NOT_ALLOWED_MESSAGE);
  }
  return true;
});

const createRules = [
  titleRule(),
  body('category').isIn(CATEGORIES).withMessage(CATEGORY_MESSAGE),
  body('type').isIn(TYPES).withMessage(TYPE_MESSAGE),
  body('timesOfDay').if(isRecurring).custom(isTimesOfDay).withMessage(TIMES_MESSAGE),
  body('daysOfWeek').if(isRecurring).custom(isDaysOfWeek).withMessage(DAYS_MESSAGE),
  body('startDate').if(isRecurring).custom(isValidDateString).withMessage(DATE_MESSAGE),
  body('endDate').if(isRecurring).optional().custom(isEndDate).withMessage(END_DATE_MESSAGE),
  body('oneTimeAt')
    .if(isOneTime)
    .custom(isIsoMoment)
    .withMessage(MOMENT_MESSAGE)
    .bail()
    .customSanitizer((value) => new Date(value)),
  notesRule,
  createMedicineRule,
  ...medicineFieldRules,
];

// PATCH accepts any subset. Rules that depend on the stored reminder (its type, its
// category) are checked by the service, which has the reminder.
const updateRules = [
  idRule,
  titleRule().optional(),
  body('category').optional().isIn(CATEGORIES).withMessage(CATEGORY_MESSAGE),
  body('type').optional().isIn(TYPES).withMessage(TYPE_MESSAGE),
  body('timesOfDay').optional().custom(isTimesOfDay).withMessage(TIMES_MESSAGE),
  body('daysOfWeek').optional().custom(isDaysOfWeek).withMessage(DAYS_MESSAGE),
  body('startDate').optional().custom(isValidDateString).withMessage(DATE_MESSAGE),
  body('endDate').optional().custom(isEndDate).withMessage(END_DATE_MESSAGE),
  body('oneTimeAt')
    .optional()
    .custom(isIsoMoment)
    .withMessage(MOMENT_MESSAGE)
    .bail()
    .customSanitizer((value) => new Date(value)),
  notesRule,
  body('medicine').optional().custom(isPlainObject).withMessage(MEDICINE_NEEDED_MESSAGE),
  ...medicineFieldRules,
];

// ?category=skincare,haircare becomes ['skincare', 'haircare']. Any unknown value is a 400.
const listRules = [
  query('category')
    .optional()
    .custom(
      (value) =>
        typeof value === 'string' && value.split(',').every((item) => CATEGORIES.includes(item)),
    )
    .withMessage('Use one or more of: medicine, skincare, haircare, gym, booking, other')
    .bail()
    .customSanitizer((value) => value.split(',')),
];

const occurrenceRules = [
  query('date').optional().custom(isValidDateString).withMessage(DATE_MESSAGE),
];

const idOnlyRules = [idRule];

const eventRules = [
  idRule,
  body('scheduledAt')
    .custom(isIsoMoment)
    .withMessage(MOMENT_MESSAGE)
    .bail()
    .customSanitizer((value) => new Date(value)),
  body('status').isIn(EVENT_STATUSES).withMessage('Use done, skipped or pending'),
];

module.exports = {
  createRules,
  updateRules,
  listRules,
  occurrenceRules,
  idOnlyRules,
  eventRules,
};
