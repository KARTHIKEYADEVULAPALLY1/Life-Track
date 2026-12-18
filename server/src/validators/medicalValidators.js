const { body, query } = require('express-validator');

const { isValidTimeOfDay } = require('../utils/dates');

// Rules for docs/API.md section 12. Confirm treats every row as untrusted user input,
// whatever the AI said earlier: one bad row fails the whole request.

const FOOD_TIMINGS = ['before', 'after', 'bedtime', 'none'];

const FREQUENCY_MESSAGE = 'Choose 1 to 4 times a day';
const FOOD_TIMING_MESSAGE = 'Choose before food, after food, at bedtime or no timing';
const MEDICINES_MESSAGE = 'Add 1 to 20 medicines';
const NAME_MESSAGE = 'Enter a name of 1 to 80 characters';
const DOSE_MESSAGE = 'The dose can be up to 40 characters';
const TIMES_MESSAGE = 'Add 1 to 6 different times, for example 08:30';
const DURATION_MESSAGE = 'Enter a whole number of days from 1 to 365';
const TABLETS_MESSAGE = 'Enter a number from 0.25 to 20';
const STOCK_MESSAGE = 'Enter a number from 0 to 10000';
const NOTES_MESSAGE = 'Notes can be up to 500 characters';

function isNumberBetween(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isTimesOfDay = (value) =>
  Array.isArray(value) &&
  value.length >= 1 &&
  value.length <= 6 &&
  value.every(isValidTimeOfDay) &&
  new Set(value).size === value.length;

const suggestTimesRules = [
  query('frequencyPerDay').isInt({ min: 1, max: 4 }).withMessage(FREQUENCY_MESSAGE).bail().toInt(),
  query('foodTiming').isIn(FOOD_TIMINGS).withMessage(FOOD_TIMING_MESSAGE),
];

const confirmRules = [
  body('medicines')
    .custom((value) => Array.isArray(value) && value.length >= 1 && value.length <= 20)
    .withMessage(MEDICINES_MESSAGE),
  body('medicines.*').custom(isPlainObject).withMessage('Each medicine must be an object'),
  body('medicines.*.name')
    .isString()
    .withMessage(NAME_MESSAGE)
    .bail()
    .trim()
    .isLength({ min: 1, max: 80 })
    .withMessage(NAME_MESSAGE),
  body('medicines.*.dose')
    .optional()
    .isString()
    .withMessage(DOSE_MESSAGE)
    .bail()
    .trim()
    .isLength({ max: 40 })
    .withMessage(DOSE_MESSAGE),
  body('medicines.*.times').custom(isTimesOfDay).withMessage(TIMES_MESSAGE),
  body('medicines.*.durationDays')
    .custom((value) => Number.isInteger(value) && value >= 1 && value <= 365)
    .withMessage(DURATION_MESSAGE),
  body('medicines.*.tabletsPerIntake')
    .optional()
    .custom((value) => isNumberBetween(value, 0.25, 20))
    .withMessage(TABLETS_MESSAGE),
  body('medicines.*.stockCount')
    .optional()
    .custom((value) => value === null || isNumberBetween(value, 0, 10000))
    .withMessage(STOCK_MESSAGE),
  body('medicines.*.notes')
    .optional()
    .isString()
    .withMessage(NOTES_MESSAGE)
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage(NOTES_MESSAGE),
];

module.exports = { suggestTimesRules, confirmRules, FOOD_TIMINGS };
