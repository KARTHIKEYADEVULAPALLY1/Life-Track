const AppError = require('../utils/AppError');

// Use after requireAuth, which puts the signed-in user on req.user.
// A feature whose profile is switched off answers 404, as if it did not exist
// (docs/API.md section 1). The answer comes from the saved user, never from the request.
function requireProfile(profile) {
  return function checkProfile(req, _res, next) {
    if (!req.user.profiles.includes(profile)) {
      throw new AppError(404, 'Not found');
    }
    next();
  };
}

module.exports = requireProfile;
