const { body, param, query } = require('express-validator');

const { isValidDateString } = require('../utils/dates');

// Rules for docs/API.md section 10. Each message is shown next to its field.

const SUBJECT_MESSAGE = 'Choose a subject';
const DATE_MESSAGE = 'Enter a real date as YYYY-MM-DD';

const idRule = param('id').isMongoId().withMessage('That is not a valid exam id');

const listRules = [
  query('all').optional().isBoolean().withMessage('Use true or false').bail().toBoolean(),
];

const createRules = [
  body('subjectId').isMongoId().withMessage(SUBJECT_MESSAGE),
  body('date').custom(isValidDateString).withMessage(DATE_MESSAGE),
];

const updateRules = [
  idRule,
  body('subjectId').optional().isMongoId().withMessage(SUBJECT_MESSAGE),
  body('date').optional().custom(isValidDateString).withMessage(DATE_MESSAGE),
];

const idOnlyRules = [idRule];

module.exports = { listRules, createRules, updateRules, idOnlyRules };
