const { rateLimit } = require('express-rate-limit');

const AppError = require('../utils/AppError');

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

// Slows down password guessing: 10 login attempts per 15 minutes from one IP address.
// Counts are kept in memory, which is enough for one server instance.
// The library adds the Retry-After header before it calls the handler.
const loginRateLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES_MS,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError(429, 'Too many login attempts. Please try again in a few minutes.'));
  },
});

module.exports = { loginRateLimit };
