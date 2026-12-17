const AppError = require('../utils/AppError');

// Runs when no route matched. It hands a 404 to the central error handler.
function notFound(_req, _res, next) {
  next(new AppError(404, 'Not found'));
}

module.exports = notFound;
