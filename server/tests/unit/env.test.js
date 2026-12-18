const { loadEnv } = require('../../src/config/env');

// Runs the check with one variable changed, then puts the old value back.
// A value of undefined removes the variable.
function loadEnvWith(name, value) {
  const savedValue = process.env[name];
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }

  try {
    return loadEnv();
  } finally {
    process.env[name] = savedValue;
  }
}

describe('loadEnv', () => {
  test('returns the configuration when every variable is set', () => {
    const env = loadEnv();

    expect(env.port).toBe(5000);
    expect(env.geminiTimeoutMs).toBe(20000);
    expect(env.maxUploadMb).toBe(5);
  });

  test('refuses to start and names a missing variable', () => {
    expect(() => loadEnvWith('JWT_SECRET', undefined)).toThrow('JWT_SECRET is missing');
  });

  test('treats a value of only spaces as missing', () => {
    expect(() => loadEnvWith('MONGODB_URI', '   ')).toThrow('MONGODB_URI is missing');
  });

  test('never prints a value in the error message', () => {
    const badSecret = 'too-short-secret';

    expect(() => loadEnvWith('JWT_SECRET', badSecret)).toThrow('JWT_SECRET');
    expect(() => loadEnvWith('JWT_SECRET', badSecret)).not.toThrow(badSecret);
  });

  test('refuses a number variable that is not a whole number above 0', () => {
    expect(() => loadEnvWith('PORT', 'abc')).toThrow('PORT');
    expect(() => loadEnvWith('MAX_UPLOAD_MB', 'Infinity')).toThrow('MAX_UPLOAD_MB');
    expect(() => loadEnvWith('GEMINI_TIMEOUT_MS', '-1')).toThrow('GEMINI_TIMEOUT_MS');
    expect(() => loadEnvWith('PORT', '70000')).toThrow('PORT');
  });

  test('refuses an unknown NODE_ENV', () => {
    expect(() => loadEnvWith('NODE_ENV', 'prod')).toThrow('NODE_ENV');
  });

  test('accepts a bare Gemini model name', () => {
    expect(loadEnvWith('GEMINI_MODEL', 'gemini-3.5-flash').geminiModel).toBe('gemini-3.5-flash');
    expect(loadEnvWith('GEMINI_MODEL', 'gemini-3.5-flash-lite').geminiModel).toBe(
      'gemini-3.5-flash-lite',
    );
  });

  // "my-vision-model" does not appear in the error text, so "not printed" is a real check.
  test.each([
    ['a trailing space', 'my-vision-model '],
    ['a leading space', ' my-vision-model'],
    ['a space inside', 'my vision model'],
    ['a trailing tab', 'my-vision-model\t'],
    ['quotes', '"my-vision-model"'],
    ['the "models/" prefix', 'models/my-vision-model'],
  ])('refuses a Gemini model name with %s, without printing it', (_case, value) => {
    expect(() => loadEnvWith('GEMINI_MODEL', value)).toThrow('GEMINI_MODEL must be the model name');
    expect(() => loadEnvWith('GEMINI_MODEL', value)).not.toThrow('my-vision-model');
    expect(() => loadEnvWith('GEMINI_MODEL', value)).not.toThrow('my vision model');
  });

  test('refuses the placeholders from .env.example', () => {
    const exampleSecret = 'replace-with-at-least-32-random-characters';
    const exampleUri = 'mongodb+srv://<user>:<password>@<cluster>/lifetrack';

    expect(() => loadEnvWith('JWT_SECRET', exampleSecret)).toThrow('JWT_SECRET');
    expect(() => loadEnvWith('MONGODB_URI', exampleUri)).toThrow('MONGODB_URI');
    expect(() => loadEnvWith('GEMINI_MODEL', 'replace-with-current-vision-model-name')).toThrow(
      'GEMINI_MODEL still holds the example placeholder',
    );
  });
});
