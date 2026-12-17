// The one error class thrown on purpose.
// statusCode: the HTTP status to send.
// message: safe to show to the user.
// fields: optional map of field name to message, for validation errors.
class AppError extends Error {
  constructor(statusCode, message, fields = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.fields = fields;
  }
}

module.exports = AppError;
