const { body, param } = require('express-validator');

const { isValidDateString } = require('../utils/dates');

// Rules for docs/API.md section 8. Each message is shown next to its field.

const START_MESSAGE = 'Enter a real date as YYYY-MM-DD';
const END_MESSAGE = 'Enter a real date that is not before the start date';
const LABEL_MESSAGE = 'The label can be up to 60 characters';

const idRule = param('id').isMongoId().withMessage('That is not a valid holiday id');

// "YYYY-MM-DD" strings compare correctly as text. The start date is compared only when
// it is sent in the same request; otherwise the service compares with the stored one.
function isEndDate(value, { req }) {
  if (!isValidDateString(value)) return false;
  const start = req.body.startDate;
  return !isValidDateString(start) || value >= start;
}

const labelRule = body('label')
  .optional()
  .isString()
  .withMessage(LABEL_MESSAGE)
  .bail()
  .trim()
  .isLength({ max: 60 })
  .withMessage(LABEL_MESSAGE);

const createRules = [
  body('startDate').custom(isValidDateString).withMessage(START_MESSAGE),
  body('endDate').optional().custom(isEndDate).withMessage(END_MESSAGE),
  labelRule,
];

const updateRules = [
  idRule,
  body('startDate').optional().custom(isValidDateString).withMessage(START_MESSAGE),
  body('endDate').optional().custom(isEndDate).withMessage(END_MESSAGE),
  labelRule,
];

const idOnlyRules = [idRule];

module.exports = { createRules, updateRules, idOnlyRules };
