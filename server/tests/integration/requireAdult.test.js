const express = require('express');
const cookieParser = require('cookie-parser');
const request = require('supertest');

const app = require('../../src/app');
const requireAuth = require('../../src/middleware/auth');
const requireAdult = require('../../src/middleware/requireAdult');
const errorHandler = require('../../src/middleware/errorHandler');
const { sendSuccess } = require('../../src/utils/respond');
const { connectTestDb, clearTestDb, disconnectTestDb } = require('../helpers/testDb');
const { validRegistration, sessionCookie, expectError } = require('../helpers/testUsers');

// There are no medical routes yet, so the middleware is tested on a small app
// of its own that uses the real requireAuth and requireAdult, in the order the
// medical routes will use them.
const NOT_ADULT_MESSAGE =
  'Reading prescriptions is available for users aged 18 and over. You can still add medicines by hand.';

const testApp = express();
testApp.use(cookieParser());
testApp.get('/medical-test', requireAuth, requireAdult, (_req, res) =>
  sendSuccess(res, null, 'OK'),
);
testApp.use(errorHandler);

jest.setTimeout(30000);
beforeAll(connectTestDb, 180000);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

// Registers through the real API and returns the session cookie ("lt_session=...")
// so it can be sent to the test app.
async function signUp(isAdult) {
  const response = await request(app)
    .post('/api/auth/register')
    .send(validRegistration({ isAdult }));
  return sessionCookie(response).split(';')[0];
}

describe('requireAdult', () => {
  test('lets an adult through', async () => {
    const cookie = await signUp(true);

    const response = await request(testApp).get('/medical-test').set('Cookie', cookie);

    expect(response.status).toBe(200);
  });

  test('returns 403 with the exact message for a user who is not an adult', async () => {
    const cookie = await signUp(false);

    const response = await request(testApp).get('/medical-test').set('Cookie', cookie);

    expectError(response, 403);
    expect(response.body.message).toBe(NOT_ADULT_MESSAGE);
  });

  test('a user who is not signed in gets 401, not 403', async () => {
    const response = await request(testApp).get('/medical-test');

    expectError(response, 401);
  });
});
