const { loadEnv } = require('../../src/config/env');

describe('loadEnv', () => {
  test('returns the configuration when every variable is set', () => {
    const env = loadEnv();

    expect(env.port).toBe(5000);
    expect(env.geminiTimeoutMs).toBe(20000);
    expect(env.maxUploadMb).toBe(5);
  });

  test('refuses to start and names the missing variable, without printing values', () => {
    const savedSecret = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;

    try {
      expect(() => loadEnv()).toThrow('JWT_SECRET');
      expect(() => loadEnv()).not.toThrow(process.env.GEMINI_API_KEY);
    } finally {
      process.env.JWT_SECRET = savedSecret;
    }
  });

  test('refuses to start when a number variable is not a number', () => {
    const savedPort = process.env.PORT;
    process.env.PORT = 'abc';

    try {
      expect(() => loadEnv()).toThrow('PORT');
    } finally {
      process.env.PORT = savedPort;
    }
  });
});
