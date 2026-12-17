const { matchedData } = require('express-validator');

const userService = require('../services/userService');
const { toPublicUser } = require('../utils/publicUser');
const { sendSuccess } = require('../utils/respond');

// req.user is the signed-in user, loaded by requireAuth.
// matchedData returns only the fields that passed validation.

async function completeOnboarding(req, res) {
  const { user, created } = await userService.completeOnboarding(req.user, matchedData(req));
  return sendSuccess(res, { user: toPublicUser(user), created }, "You're all set");
}

async function updateSettings(req, res) {
  const user = await userService.updateSettings(req.user, matchedData(req));
  return sendSuccess(res, { user: toPublicUser(user) }, 'Settings saved');
}

module.exports = { completeOnboarding, updateSettings };
