// The session lives in one cookie that page scripts cannot read (httpOnly).
// sameSite "lax" stops other sites sending it with their own POST requests.
// "secure" (HTTPS only) is on in production; local development runs over plain HTTP.

const SESSION_COOKIE_NAME = 'lt_session';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function baseCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE_NAME, token, { ...baseCookieOptions(), maxAge: SEVEN_DAYS_MS });
}

// The options must match the ones used to set the cookie, or the browser keeps it.
function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, baseCookieOptions());
}

module.exports = { SESSION_COOKIE_NAME, setSessionCookie, clearSessionCookie };
