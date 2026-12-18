const { body, param } = require('express-validator');

const { isValidTimeOfDay } = require('../utils/dates');

// Rules for docs/API.md section 7. Each message is shown next to its field.

const SUBJECT_MESSAGE = 'Choose a subject';
const DAY_MESSAGE = 'Choose a day of the week';
const TIME_MESSAGE = 'Enter a time such as 09:00';
const ORDER_MESSAGE = 'The end must be later than the start';

const idRule = param('id').isMongoId().withMessage('That is not a valid class id');

const isDayOfWeek = (value) => Number.isInteger(value) && value >= 0 && value <= 6;

// "HH:mm" strings compare correctly as text. Checked only when both times are sent
// and valid; a missing or bad time already has its own message.
function isEndLater(endTime, { req }) {
  const { startTime } = req.body;
  if (!isValidTimeOfDay(startTime) || !isValidTimeOfDay(endTime)) return true;
  return endTime > startTime;
}

const createRules = [
  body('subjectId').isMongoId().withMessage(SUBJECT_MESSAGE),
  body('dayOfWeek').custom(isDayOfWeek).withMessage(DAY_MESSAGE),
  body('startTime').custom(isValidTimeOfDay).withMessage(TIME_MESSAGE),
  body('endTime')
    .custom(isValidTimeOfDay)
    .withMessage(TIME_MESSAGE)
    .bail()
    .custom(isEndLater)
    .withMessage(ORDER_MESSAGE),
];

// PATCH accepts any subset. When only one time is sent, the service checks it against
// the stored other one.
const updateRules = [
  idRule,
  body('subjectId').optional().isMongoId().withMessage(SUBJECT_MESSAGE),
  body('dayOfWeek').optional().custom(isDayOfWeek).withMessage(DAY_MESSAGE),
  body('startTime').optional().custom(isValidTimeOfDay).withMessage(TIME_MESSAGE),
  body('endTime')
    .optional()
    .custom(isValidTimeOfDay)
    .withMessage(TIME_MESSAGE)
    .bail()
    .custom(isEndLater)
    .withMessage(ORDER_MESSAGE),
];

const idOnlyRules = [idRule];

module.exports = { createRules, updateRules, idOnlyRules };
