const { matchedData } = require('express-validator');

const authService = require('../services/authService');
const { toPublicUser } = require('../utils/publicUser');
const { sendSuccess } = require('../utils/respond');
const { setSessionCookie, clearSessionCookie } = require('../utils/sessionCookie');

// matchedData returns only the fields that passed validation, so anything
// else in the body is ignored.

function startSession(res, user) {
  setSessionCookie(res, authService.createSessionToken(user.id));
}

async function register(req, res) {
  const user = await authService.registerUser(matchedData(req));
  startSession(res, user);
  return sendSuccess(res, { user: toPublicUser(user) }, 'Account created', 201);
}

async function login(req, res) {
  const user = await authService.loginUser(matchedData(req));
  startSession(res, user);
  return sendSuccess(res, { user: toPublicUser(user) }, 'Logged in');
}

function logout(_req, res) {
  clearSessionCookie(res);
  return sendSuccess(res, null, 'Logged out');
}

// requireAuth has already loaded the signed-in user.
function getMe(req, res) {
  return sendSuccess(res, { user: toPublicUser(req.user) }, 'OK');
}

module.exports = { register, login, logout, getMe };
