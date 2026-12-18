const { body, param } = require('express-validator');

// Rules for docs/API.md section 6. Each message is shown next to its field.

const NAME_MESSAGE = 'Enter a name of 1 to 60 characters';

const idRule = param('id').isMongoId().withMessage('That is not a valid subject id');

function nameRule() {
  return body('name')
    .isString()
    .withMessage(NAME_MESSAGE)
    .bail()
    .trim()
    .isLength({ min: 1, max: 60 })
    .withMessage(NAME_MESSAGE);
}

const createRules = [nameRule()];
const updateRules = [idRule, nameRule()];
const idOnlyRules = [idRule];

module.exports = { createRules, updateRules, idOnlyRules };
