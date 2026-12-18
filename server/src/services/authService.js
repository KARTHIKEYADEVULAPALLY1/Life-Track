const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const AppError = require('../utils/AppError');

// Registering, logging in, and the session token.

// Cost 12 makes each hash slow on purpose, so stolen hashes are hard to guess.
// Tests use a low cost only to stay fast.
const HASH_COST = process.env.NODE_ENV === 'test' ? 4 : 12;
const TOKEN_ALGORITHM = 'HS256';
const WRONG_LOGIN_MESSAGE = 'Email or password is incorrect';

// Compared against when the email is unknown, so that login takes about as long
// either way and does not reveal which emails have an account.
const PLACEHOLDER_HASH = bcrypt.hashSync('placeholder-not-a-real-password', HASH_COST);

// The token holds only the user id. It is signed, so it cannot be changed unnoticed.
function createSessionToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    algorithm: TOKEN_ALGORITHM,
    expiresIn: process.env.JWT_EXPIRES_IN,
  });
}

async function registerUser({ name, email, password, timeZone, isAdult }) {
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError(409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, HASH_COST);
  // isAdult is the user's own answer (true or false, checked by the validator).
  // The time it was given is set here, never taken from the request.
  return User.create({ name, email, passwordHash, timeZone, isAdult, ageAnsweredAt: new Date() });
}

async function loginUser({ email, password }) {
  // passwordHash is hidden by default, so it is asked for by name.
  const user = await User.findOne({ email }).select('+passwordHash');
  const hashToCheck = user ? user.passwordHash : PLACEHOLDER_HASH;
  const passwordMatches = await bcrypt.compare(password, hashToCheck);

  // One message for both cases, so nobody can test which emails are registered.
  if (!user || !passwordMatches) {
    throw new AppError(401, WRONG_LOGIN_MESSAGE);
  }
  return user;
}

// Throws if the token is forged or expired; the error handler turns that into a 401.
async function getUserFromSessionToken(token) {
  const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: [TOKEN_ALGORITHM] });
  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError(401, 'Please log in again');
  }
  return user;
}

module.exports = { createSessionToken, registerUser, loginUser, getUserFromSessionToken };
