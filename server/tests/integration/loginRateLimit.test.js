const request = require('supertest');

const app = require('../../src/app');
const { connectTestDb, clearTestDb, disconnectTestDb } = require('../helpers/testDb');
const { PASSWORD, registerUser, expectError } = require('../helpers/testUsers');

// The login limit is counted in memory, per copy of the app. Jest gives each test
// file its own copy, so this file has its own counter. Keep it to this one test:
// a second test here would start with the counter already used up.

beforeAll(connectTestDb, 180000);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

const LOGIN = '/api/auth/login';
const FIFTEEN_MINUTES_IN_SECONDS = 15 * 60;

describe('login rate limit', () => {
  // Eleven password checks take a while, so this test gets a longer time limit.
  test('the 11th login in 15 minutes returns 429 with a Retry-After header', async () => {
    await registerUser(request(app));
    const wrongLogin = { email: 'asha@example.com', password: 'wrong-horse-42' };

    // The first 10 requests are answered normally (401 here: the password is wrong).
    for (let attempt = 1; attempt <= 10; attempt += 1) {
      const response = await request(app).post(LOGIN).send(wrongLogin);
      expect(response.status).toBe(401);
    }

    const limited = await request(app).post(LOGIN).send(wrongLogin);

    expectError(limited, 429);
    const retryAfter = Number(limited.headers['retry-after']);
    expect(Number.isInteger(retryAfter)).toBe(true);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(FIFTEEN_MINUTES_IN_SECONDS);

    // Even the right password is refused while the limit is reached.
    const correctLogin = await request(app)
      .post(LOGIN)
      .send({ email: 'asha@example.com', password: PASSWORD });
    expectError(correctLogin, 429);

    // The limit is on login only: other routes still answer.
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
  }, 60000);
});
