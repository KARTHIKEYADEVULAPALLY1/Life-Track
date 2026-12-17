const AppError = require('../utils/AppError');
const { sendError } = require('../utils/respond');

// Turns errors thrown by libraries into an AppError, following the table in
// ARCHITECTURE.md section 7. Returns null when the error is not a known kind.
// Libraries are recognised by the error's name, code or type, so this file
// does not need to import them.
function toAppError(err) {
  if (err instanceof AppError) {
    return err;
  }
  // Mongoose: a value failed schema validation or could not be converted.
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return new AppError(400, 'Some of the information sent is not valid');
  }
  // MongoDB: a unique index stopped a duplicate.
  if (err.code === 11000) {
    return new AppError(409, 'That already exists');
  }
  // jsonwebtoken: the session token is invalid or has expired.
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return new AppError(401, 'Please log in again');
  }
  // express.json: body over the size limit. multer: file over the size limit.
  if (err.type === 'entity.too.large' || err.code === 'LIMIT_FILE_SIZE') {
    return new AppError(413, 'That is too large to upload');
  }
  // express.json: body is not valid JSON. multer: any other upload problem.
  if (err.type === 'entity.parse.failed' || err.name === 'MulterError') {
    return new AppError(400, 'The request could not be read');
  }
  // Any other problem Express found with the request itself (for example an
  // unsupported encoding). These carry a 4xx status and can quote what was sent,
  // so they get a fixed message and are not logged.
  if (err.status >= 400 && err.status < 500) {
    return new AppError(err.status, 'The request could not be read');
  }
  return null;
}

// The stack starts with the error's name and message. Never request values.
function logUnexpectedError(err) {
  console.error(err.stack || String(err));
}

// The last middleware. Express knows it is an error handler because it takes four arguments.
function errorHandler(err, _req, res, next) {
  // If part of a response has already gone out, let Express close the connection.
  if (res.headersSent) {
    return next(err);
  }

  const knownError = toAppError(err);
  if (knownError) {
    const data = knownError.fields ? { fields: knownError.fields } : null;
    return sendError(res, knownError.statusCode, knownError.message, data);
  }

  logUnexpectedError(err);
  return sendError(res, 500, 'Something went wrong. Please try again.');
}

module.exports = errorHandler;
