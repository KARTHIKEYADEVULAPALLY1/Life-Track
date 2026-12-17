const { getUserFromSessionToken } = require('../services/authService');
const AppError = require('../utils/AppError');
const { SESSION_COOKIE_NAME } = require('../utils/sessionCookie');

// Protects a route. The user comes only from the session cookie, never from
// the body, query or path. Later handlers read the signed-in user from req.user.
async function requireAuth(req, _res, next) {
  const token = req.cookies[SESSION_COOKIE_NAME];
  if (!token) {
    throw new AppError(401, 'Please log in');
  }
  req.user = await getUserFromSessionToken(token);
  next();
}

module.exports = requireAuth;
