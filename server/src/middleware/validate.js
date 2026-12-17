const { validationResult } = require('express-validator');

const AppError = require('../utils/AppError');

// Runs after a route's validation rules. If any rule failed, it stops the request
// with a 400 that lists one message per field, so the form can show each one.
function validate(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const fields = {};
  for (const error of result.array()) {
    // Keep the first message for each field.
    if (error.path && !fields[error.path]) {
      fields[error.path] = error.msg;
    }
  }
  return next(new AppError(400, 'Please check the highlighted fields', fields));
}

module.exports = validate;
