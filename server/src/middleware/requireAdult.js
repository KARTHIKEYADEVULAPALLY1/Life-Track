const AppError = require('../utils/AppError');

const NOT_ADULT_MESSAGE =
  'Reading prescriptions is available for users aged 18 and over. You can still add medicines by hand.';

// Use after requireAuth, which puts the signed-in user on req.user.
// Only the AI prescription-reading (medical) routes use it: Google's Gemini API
// terms require users of the AI feature to be 18 or older.
// The answer comes from the saved user, never from the request.
function requireAdult(req, _res, next) {
  if (req.user.isAdult !== true) {
    throw new AppError(403, NOT_ADULT_MESSAGE);
  }
  next();
}

module.exports = requireAdult;
