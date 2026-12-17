const { body } = require('express-validator');

const { isValidTimeZone } = require('../utils/dates');

// Rules for docs/API.md section 2. Each message is shown next to its field.

const emailRule = body('email')
  .isString()
  .withMessage('Enter your email address')
  .bail()
  .trim()
  .toLowerCase()
  .isEmail()
  .withMessage('Enter a valid email address')
  .isLength({ max: 254 })
  .withMessage('Enter a valid email address');

const registerRules = [
  body('name')
    .isString()
    .withMessage('Enter your name')
    .bail()
    .trim()
    .isLength({ min: 1, max: 80 })
    .withMessage('Enter a name of 1 to 80 characters'),
  emailRule,
  // The password is never trimmed or changed: it is used exactly as typed.
  body('password')
    .isString()
    .withMessage('Enter a password')
    .bail()
    .isLength({ min: 8, max: 72 })
    .withMessage('Use 8 to 72 characters'),
  body('timeZone').custom(isValidTimeZone).withMessage('Your time zone was not recognised'),
  // Must be the JSON value true, not the text "true" or the number 1.
  body('ageConfirmed')
    .custom((value) => value === true)
    .withMessage('You must confirm you are 18 or older'),
];

const loginRules = [
  emailRule,
  body('password')
    .isString()
    .withMessage('Enter your password')
    .bail()
    .notEmpty()
    .withMessage('Enter your password'),
];

module.exports = { registerRules, loginRules };
