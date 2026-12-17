// Runs before each test file (see "setupFiles" in package.json).
// Tests never read server/.env. These are fake, test-only values, not real secrets.
process.env.NODE_ENV = 'test';
process.env.PORT = '5000';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/lifetrack-test-not-used';
process.env.JWT_SECRET = 'test-only-value-not-a-real-secret';
process.env.JWT_EXPIRES_IN = '7d';
process.env.GEMINI_API_KEY = 'test-only-value-not-a-real-key';
process.env.GEMINI_MODEL = 'test-model';
process.env.GEMINI_TIMEOUT_MS = '20000';
process.env.MAX_UPLOAD_MB = '5';
