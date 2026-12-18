const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = require('../../src/app');
const User = require('../../src/models/User');
const { connectTestDb, clearTestDb, disconnectTestDb } = require('../helpers/testDb');
const {
  PASSWORD,
  validRegistration,
  registerUser,
  userShape,
  sessionCookie,
  expectStandardShape,
  expectNonEmptyString,
  expectError,
  expectValidationError,
} = require('../helpers/testUsers');

// This file sends 5 login requests in total. Keep it under 10: the login rate
// limit counts per test file (see loginRateLimit.test.js).

// Password hashing is slow on purpose, so allow more than Jest's default 5 seconds.
jest.setTimeout(30000);

// The first run downloads MongoDB, which can take a few minutes.
beforeAll(connectTestDb, 180000);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

const REGISTER = '/api/auth/register';
const LOGIN = '/api/auth/login';
const LOGOUT = '/api/auth/logout';
const ME = '/api/auth/me';

describe('POST /api/auth/register', () => {
  test('register succeeds: 201, the user without a password, and the session cookie', async () => {
    const response = await request(app).post(REGISTER).send(validRegistration());

    expect(response.status).toBe(201);
    expectStandardShape(response.body);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('Account created');
    // toEqual fails on any extra key, so this also proves no password field is returned.
    expect(response.body.data).toEqual({ user: userShape() });
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.body.data.user.password).toBeUndefined();
    expect(JSON.stringify(response.body)).not.toContain(PASSWORD);

    const cookie = sessionCookie(response);
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    expect(cookie).toMatch(/;\s*Path=\//i);
    // Tests run with NODE_ENV=test. Secure is added only in production.
    expect(cookie).not.toMatch(/;\s*Secure/i);
  });

  test('register does not store the password in plain text', async () => {
    await request(app).post(REGISTER).send(validRegistration());

    const stored = await User.findOne({ email: 'asha@example.com' }).select('+passwordHash');

    expect(stored.passwordHash).not.toBe(PASSWORD);
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/); // the start of every bcrypt hash
    expect(await bcrypt.compare(PASSWORD, stored.passwordHash)).toBe(true);
    expect(JSON.stringify(stored.toObject())).not.toContain(PASSWORD);
  });

  test('the password hash is left out of an ordinary query', async () => {
    await request(app).post(REGISTER).send(validRegistration());

    const stored = await User.findOne({ email: 'asha@example.com' });

    expect(stored.passwordHash).toBeUndefined();
  });

  test('register with Yes stores isAdult true and when the question was answered', async () => {
    const before = Date.now();
    await request(app)
      .post(REGISTER)
      .send(validRegistration({ isAdult: true }));

    const stored = await User.findOne({ email: 'asha@example.com' });

    expect(stored.isAdult).toBe(true);
    expect(stored.ageAnsweredAt).toBeInstanceOf(Date);
    // One second of slack in case the stored date is rounded.
    expect(stored.ageAnsweredAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(stored.ageAnsweredAt.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
  });

  test('register with No is allowed: 201, isAdult false, signed in', async () => {
    const agent = request.agent(app);

    const response = await agent.post(REGISTER).send(validRegistration({ isAdult: false }));

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({ user: userShape({ isAdult: false }) });
    expect(sessionCookie(response)).toBeDefined();

    const stored = await User.findOne({ email: 'asha@example.com' });
    expect(stored.isAdult).toBe(false);
    expect(stored.ageAnsweredAt).toBeInstanceOf(Date);

    const me = await agent.get(ME);
    expect(me.status).toBe(200);
    expect(me.body.data.user.isAdult).toBe(false);
  });

  test('register signs the user in: /me works straight afterwards', async () => {
    const agent = request.agent(app);
    const user = await registerUser(agent);

    const response = await agent.get(ME);

    expect(response.status).toBe(200);
    expect(response.body.data.user.id).toBe(user.id);
  });

  test('the email is stored and returned in lower case', async () => {
    const response = await request(app)
      .post(REGISTER)
      .send(validRegistration({ email: 'Asha@Example.COM' }));

    expect(response.status).toBe(201);
    expect(response.body.data.user.email).toBe('asha@example.com');
  });

  test('registering a duplicate email returns 409', async () => {
    await registerUser(request(app));

    const response = await request(app)
      .post(REGISTER)
      .send(validRegistration({ name: 'Second Asha' }));

    expectError(response, 409);
    expect(sessionCookie(response)).toBeUndefined();
    expect(await User.countDocuments()).toBe(1);
  });

  test('registering a duplicate email that differs only in letter case returns 409', async () => {
    await registerUser(request(app));

    const response = await request(app)
      .post(REGISTER)
      .send(validRegistration({ email: 'ASHA@Example.com' }));

    expectError(response, 409);
    expect(await User.countDocuments()).toBe(1);
  });

  test.each([
    ['missing', undefined],
    ['the string "true"', 'true'],
    ['the number 1', 1],
    ['null', null],
  ])(
    'registering without a Yes or No answer returns 400 (isAdult is %s)',
    async (_label, isAdult) => {
      const response = await request(app).post(REGISTER).send(validRegistration({ isAdult }));

      expectValidationError(response, 'isAdult');
      expect(sessionCookie(response)).toBeUndefined();
      expect(await User.countDocuments()).toBe(0);
    },
  );

  test.each([
    ['a bad email', 'email', 'not-an-email'],
    ['a password of 7 characters', 'password', 'a'.repeat(7)],
    ['a password of 73 characters', 'password', 'a'.repeat(73)],
    ['a missing name', 'name', undefined],
    ['a name of 81 characters', 'name', 'a'.repeat(81)],
    ['an invalid time zone', 'timeZone', 'Mars/Olympus_Mons'],
  ])('register with %s returns 400 naming the field', async (_label, field, value) => {
    const response = await request(app)
      .post(REGISTER)
      .send(validRegistration({ [field]: value }));

    expectValidationError(response, field);
    expect(await User.countDocuments()).toBe(0);
  });

  test.each([
    ['8 characters', 'a'.repeat(8)],
    ['72 characters', 'a'.repeat(72)],
  ])('register accepts a password of exactly %s', async (_label, password) => {
    const response = await request(app).post(REGISTER).send(validRegistration({ password }));

    expect(response.status).toBe(201);
  });

  test('register ignores fields the client is not allowed to set', async () => {
    const response = await request(app)
      .post(REGISTER)
      .send(
        validRegistration({
          onboardingCompleted: true,
          presetsApplied: ['fitness'],
          ageAnsweredAt: '2000-01-01T00:00:00.000Z',
          passwordHash: 'not-a-real-hash',
        }),
      );

    expect(response.status).toBe(201);
    expect(response.body.data.user.onboardingCompleted).toBe(false);

    const stored = await User.findOne({ email: 'asha@example.com' }).select('+passwordHash');
    expect(stored.onboardingCompleted).toBe(false);
    expect(stored.presetsApplied).toHaveLength(0);
    expect(stored.ageAnsweredAt.getUTCFullYear()).not.toBe(2000);
    expect(stored.passwordHash).not.toBe('not-a-real-hash');
  });
});

describe('POST /api/auth/login', () => {
  test('login succeeds: 200, the user, and the session cookie', async () => {
    const user = await registerUser(request(app));

    const response = await request(app)
      .post(LOGIN)
      .send({ email: 'asha@example.com', password: PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: { user: userShape({ id: user.id }) },
      message: 'Logged in',
    });

    const cookie = sessionCookie(response);
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
  });

  test('the cookie from login opens /me, and the email is matched ignoring case', async () => {
    const user = await registerUser(request(app));
    const agent = request.agent(app);

    const login = await agent.post(LOGIN).send({ email: 'ASHA@example.com', password: PASSWORD });
    const me = await agent.get(ME);

    expect(login.status).toBe(200);
    expect(me.status).toBe(200);
    expect(me.body.data.user.id).toBe(user.id);
  });

  test('login with a wrong password returns 401, and an unknown email returns 401 with the same message', async () => {
    await registerUser(request(app));

    const wrongPassword = await request(app)
      .post(LOGIN)
      .send({ email: 'asha@example.com', password: 'wrong-horse-42' });
    const unknownEmail = await request(app)
      .post(LOGIN)
      .send({ email: 'nobody@example.com', password: PASSWORD });

    expectError(wrongPassword, 401);
    expectError(unknownEmail, 401);
    // The same text for both, so the answer never reveals whether an email is registered.
    expect(unknownEmail.body.message).toBe(wrongPassword.body.message);
    expect(sessionCookie(wrongPassword)).toBeUndefined();
    expect(sessionCookie(unknownEmail)).toBeUndefined();
  });

  test('login without an email and a password returns 400 naming both fields', async () => {
    const response = await request(app).post(LOGIN).send({});

    expect(response.status).toBe(400);
    expectStandardShape(response.body);
    expect(response.body.success).toBe(false);
    expectNonEmptyString(response.body.message);
    expect(Object.keys(response.body.data.fields).sort()).toEqual(['email', 'password']);
  });
});

describe('POST /api/auth/logout', () => {
  test('logout clears the cookie and /me then returns 401', async () => {
    const agent = request.agent(app);
    await registerUser(agent);

    const logout = await agent.post(LOGOUT);

    expect(logout.status).toBe(200);
    expect(logout.body).toEqual({ success: true, data: null, message: 'Logged out' });
    // A cleared cookie is sent back with an empty value.
    expect(sessionCookie(logout)).toMatch(/^lt_session=;/);

    const me = await agent.get(ME);
    expectError(me, 401);
  });

  test('logout works without a session, so an expired session can still log out', async () => {
    const response = await request(app).post(LOGOUT);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: null, message: 'Logged out' });
  });
});

describe('GET /api/auth/me', () => {
  test('returns the signed-in user', async () => {
    const agent = request.agent(app);
    const user = await registerUser(agent);

    const response = await agent.get(ME);

    expect(response.status).toBe(200);
    expectStandardShape(response.body);
    expect(response.body.success).toBe(true);
    expectNonEmptyString(response.body.message);
    expect(response.body.data).toEqual({ user: userShape({ id: user.id }) });
  });

  test('GET /api/auth/me without a cookie returns 401 in the standard shape', async () => {
    const response = await request(app).get(ME);

    expectError(response, 401);
  });

  test('GET /api/auth/me with a garbage cookie value returns 401 in the standard shape', async () => {
    const response = await request(app).get(ME).set('Cookie', 'lt_session=not-a-real-token');

    expectError(response, 401);
  });

  test('a token whose signature was changed returns 401', async () => {
    const registered = await request(app).post(REGISTER).send(validRegistration());
    const token = sessionCookie(registered).split(';')[0].replace('lt_session=', '');

    // The untouched token works, so the 401 below can only come from the signature.
    const genuine = await request(app).get(ME).set('Cookie', `lt_session=${token}`);
    expect(genuine.status).toBe(200);

    const [header, payload, signature] = token.split('.');
    const otherFirstCharacter = signature[0] === 'A' ? 'B' : 'A';
    const tampered = `${header}.${payload}.${otherFirstCharacter}${signature.slice(1)}`;

    const response = await request(app).get(ME).set('Cookie', `lt_session=${tampered}`);

    expectError(response, 401);
  });

  test('an expired token returns 401', async () => {
    const user = await registerUser(request.agent(app));
    // Signed with the right secret, but its expiry time is already in the past.
    const expired = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: -60,
    });

    const response = await request(app).get(ME).set('Cookie', `lt_session=${expired}`);

    expectError(response, 401);
  });

  test('a request whose user was deleted after login returns 401', async () => {
    const agent = request.agent(app);
    const user = await registerUser(agent);
    await User.deleteOne({ _id: user.id });

    const me = await agent.get(ME);
    const settings = await agent.patch('/api/users/me').send({ attendanceThreshold: 80 });

    expectError(me, 401);
    expectError(settings, 401);
  });
});
