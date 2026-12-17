// Every JSON response has the same three keys: { success, data, message }.
// Controllers and the error handler send responses only through these two functions.

function sendSuccess(res, data = null, message = 'OK', statusCode = 200) {
  return res.status(statusCode).json({ success: true, data, message });
}

function sendError(res, statusCode, message, data = null) {
  return res.status(statusCode).json({ success: false, data, message });
}

module.exports = { sendSuccess, sendError };
