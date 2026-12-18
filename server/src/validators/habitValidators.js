const { body, param, query } = require('express-validator');

const { isValidDateString } = require('../utils/dates');

// Rules for docs/API.md section 4. Each message is shown next to its field.

const NAME_MESSAGE = 'Enter a name of 1 to 60 characters';
const UNIT_MESSAGE = 'Enter a unit of 1 to 20 characters, for example glasses';
const TARGET_MESSAGE = 'Enter a number greater than 0, up to 10000';
const DELTA_MESSAGE = 'Enter a number from -1000 to 1000 that is not 0';
const COUNT_MESSAGE = 'Enter a number from 0 to 100000';
const DATE_MESSAGE = 'Enter a real date as YYYY-MM-DD';

function isNumberBetween(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

const isDailyTarget = (value) => isNumberBetween(value, 0, 10000) && value > 0;
const isDelta = (value) => isNumberBetween(value, -1000, 1000) && value !== 0;
const isCount = (value) => isNumberBetween(value, 0, 100000);

const idRule = param('id').isMongoId().withMessage('That is not a valid habit id');

// Text fields share one shape: must be text, then trimmed, then the length is checked.
function textRule(field, max, message) {
  return body(field)
    .isString()
    .withMessage(message)
    .bail()
    .trim()
    .isLength({ min: 1, max })
    .withMessage(message);
}

const createRules = [
  textRule('name', 60, NAME_MESSAGE),
  textRule('unit', 20, UNIT_MESSAGE),
  body('dailyTarget').custom(isDailyTarget).withMessage(TARGET_MESSAGE),
];

// PATCH accepts any subset: a field that is not sent is not checked and not changed.
const updateRules = [
  idRule,
  textRule('name', 60, NAME_MESSAGE).optional(),
  textRule('unit', 20, UNIT_MESSAGE).optional(),
  body('dailyTarget').optional().custom(isDailyTarget).withMessage(TARGET_MESSAGE),
  body('active')
    .optional()
    .custom((value) => typeof value === 'boolean')
    .withMessage('Choose on or off'),
];

const listRules = [
  query('date').optional().custom(isValidDateString).withMessage(DATE_MESSAGE),
  query('includeInactive')
    .optional()
    .isBoolean()
    .withMessage('Use true or false')
    .bail()
    .toBoolean(),
];

const idOnlyRules = [idRule];

const logRules = [idRule, body('delta').custom(isDelta).withMessage(DELTA_MESSAGE)];

const setCountRules = [
  idRule,
  param('date').custom(isValidDateString).withMessage(DATE_MESSAGE),
  body('count').custom(isCount).withMessage(COUNT_MESSAGE),
];

module.exports = { createRules, updateRules, listRules, idOnlyRules, logRules, setCountRules };
