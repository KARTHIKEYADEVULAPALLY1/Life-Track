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
const ALLOWED_NODE_ENVS = ['development', 'test', 'production'];
const HIGHEST_PORT = 65535;
const SHORTEST_JWT_SECRET = 32;
// A bare model name such as "gemini-3.5-flash": letters, digits, dots, dashes and underscores.
// No spaces (a trailing space once made every reading fail with 404), no quotes and no
// "models/" prefix, because the name goes into Gemini's URL exactly as it is.
const MODEL_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function isMissing(name) {
  const value = process.env[name];
  return value === undefined || value.trim() === '';
}

function isPositiveWholeNumber(name) {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0;
}

// The example file's values are public, so they must never be used as real settings.
function isExamplePlaceholder(name) {
  return process.env[name].startsWith('replace-') || process.env[name].includes('<');
}

// Returns a list of what is wrong. Each entry names a variable, never its value.
function findProblems() {
  const missing = REQUIRED_VARIABLES.filter(isMissing);
  if (missing.length > 0) {
    return missing.map((name) => `${name} is missing`);
  }

  const problems = [];

  if (!ALLOWED_NODE_ENVS.includes(process.env.NODE_ENV)) {
    problems.push(`NODE_ENV must be one of: ${ALLOWED_NODE_ENVS.join(', ')}`);
  }

  NUMBER_VARIABLES.filter((name) => !isPositiveWholeNumber(name)).forEach((name) => {
    problems.push(`${name} must be a whole number greater than 0`);
  });

  if (Number(process.env.PORT) > HIGHEST_PORT) {
    problems.push(`PORT must be ${HIGHEST_PORT} or lower`);
  }

  if (isExamplePlaceholder('MONGODB_URI')) {
    problems.push('MONGODB_URI still holds the example placeholder');
  }

  if (isExamplePlaceholder('GEMINI_MODEL')) {
    problems.push('GEMINI_MODEL still holds the example placeholder');
  } else if (!MODEL_NAME_PATTERN.test(process.env.GEMINI_MODEL)) {
    problems.push(
      'GEMINI_MODEL must be the model name only, for example gemini-3.5-flash: ' +
        'no spaces, quotes or "models/" prefix',
    );
  }

  if (isExamplePlaceholder('JWT_SECRET')) {
    problems.push('JWT_SECRET still holds the example placeholder');
  } else if (process.env.JWT_SECRET.length < SHORTEST_JWT_SECRET) {
    problems.push(`JWT_SECRET must be at least ${SHORTEST_JWT_SECRET} characters`);
  }

  return problems;
}

// Returns the configuration, or throws an error that lists what to fix.
function loadEnv() {
  const problems = findProblems();
  if (problems.length > 0) {
    throw new Error(
      `The environment is not set up correctly: ${problems.join('; ')}. ` +
        'See server/.env.example for what each variable is. ' +
        'Locally, start the server with "npm run dev:server", which reads server/.env; ' +
        '"npm start" expects the host to provide the variables.',
    );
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
