// Reads the environment variables the server needs and checks them once at start-up.
// The values come from server/.env in development and from the host in production.

const REQUIRED_VARIABLES = [
  'NODE_ENV',
  'PORT',
  'MONGODB_URI',
  'JWT_SECRET',
  'JWT_EXPIRES_IN',
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'GEMINI_TIMEOUT_MS',
  'MAX_UPLOAD_MB',
];

const NUMBER_VARIABLES = ['PORT', 'GEMINI_TIMEOUT_MS', 'MAX_UPLOAD_MB'];

function isMissing(name) {
  const value = process.env[name];
  return value === undefined || value.trim() === '';
}

function isNotANumber(name) {
  return Number.isNaN(Number(process.env[name]));
}

// Returns the configuration, or throws an error that names what is wrong.
// The error lists variable names only, never their values.
function loadEnv() {
  const missing = REQUIRED_VARIABLES.filter(isMissing);
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. ` +
        'Copy server/.env.example to server/.env and fill them in.',
    );
  }

  const notNumbers = NUMBER_VARIABLES.filter(isNotANumber);
  if (notNumbers.length > 0) {
    throw new Error(`These environment variables must be numbers: ${notNumbers.join(', ')}.`);
  }

  return {
    nodeEnv: process.env.NODE_ENV,
    port: Number(process.env.PORT),
    mongodbUri: process.env.MONGODB_URI,
    jwtSecret: process.env.JWT_SECRET,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN,
    geminiApiKey: process.env.GEMINI_API_KEY,
    geminiModel: process.env.GEMINI_MODEL,
    geminiTimeoutMs: Number(process.env.GEMINI_TIMEOUT_MS),
    maxUploadMb: Number(process.env.MAX_UPLOAD_MB),
  };
}

module.exports = { loadEnv };
