const { body, query } = require('express-validator');

const { isValidDateString } = require('../utils/dates');

// Rules for docs/API.md section 9. Each message is shown next to its field.

const DATE_MESSAGE = 'Enter a real date as YYYY-MM-DD';
const STATUSES = ['attended', 'absent', 'cancelled'];

const todayRules = [query('date').optional().custom(isValidDateString).withMessage(DATE_MESSAGE)];

// "Not in the future" is checked by the service, which knows the user's time zone.
// A status of null removes the mark (Undo).
const markRules = [
  body('slotId').isMongoId().withMessage('Choose a class'),
  body('date').custom(isValidDateString).withMessage(DATE_MESSAGE),
  body('status')
    .custom((value) => value === null || STATUSES.includes(value))
    .withMessage('Use attended, absent, cancelled or null'),
];

const simulateRules = [
  query('subjectId').isMongoId().withMessage('Choose a subject'),
  query('skip')
    .isInt({ min: 0, max: 200 })
    .withMessage('Enter a whole number from 0 to 200')
    .bail()
    .toInt(),
];

module.exports = { todayRules, markRules, simulateRules };
