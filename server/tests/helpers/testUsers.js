// Shared builders and checks for the auth, onboarding and ownership tests.
// All data is invented: example.com emails and a made-up password.

const SESSION_COOKIE = 'lt_session';
const PASSWORD = 'correct-horse-42';
const DEFAULT_MEAL_TIMES = { breakfast: '08:00', lunch: '13:00', dinner: '20:00' };

// A valid register body. Pass { field: undefined } to leave a field out:
// JSON drops keys whose value is undefined.
function validRegistration(overrides = {}) {
  return {
    name: 'Asha',
    email: 'asha@example.com',
    password: PASSWORD,
    timeZone: 'Asia/Kolkata',
    isAdult: true,
    ...overrides,
  };
}

// Registers a user through the API and returns data.user.
// With request.agent(app) the agent keeps the session cookie afterwards.
async function registerUser(agent, overrides = {}) {
  const response = await agent.post('/api/auth/register').send(validRegistration(overrides));
  if (response.status !== 201) {
    throw new Error(`Test setup failed: register returned ${response.status}`);
  }
  return response.body.data.user;
}

// The user object from API.md section 2 for a freshly registered user.
function userShape(overrides = {}) {
  return {
    id: expect.stringMatching(/^[0-9a-f]{24}$/),
    name: 'Asha',
    email: 'asha@example.com',
    timeZone: 'Asia/Kolkata',
    mealTimes: DEFAULT_MEAL_TIMES,
    profiles: [],
    attendanceThreshold: 75,
    onboardingCompleted: false,
    isAdult: true,
    ...overrides,
  };
}

// The Set-Cookie line for the session cookie, or undefined when none was sent.
function sessionCookie(response) {
  const cookies = response.headers['set-cookie'] || [];
  return cookies.find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
}

function expectStandardShape(body) {
  expect(Object.keys(body).sort()).toEqual(['data', 'message', 'success']);
}

function expectNonEmptyString(value) {
  expect(typeof value).toBe('string');
  expect(value.length).toBeGreaterThan(0);
}

// An error that is not a validation error: { success: false, data: null, message }.
function expectError(response, status) {
  expect(response.status).toBe(status);
  expectStandardShape(response.body);
  expect(response.body.success).toBe(false);
  expect(response.body.data).toBeNull();
  expectNonEmptyString(response.body.message);
}

// True for "mealTimes", "mealTimes.lunch" and "profiles[0]" when field is the first part.
function belongsToField(name, field) {
  return name === field || name.startsWith(`${field}.`) || name.startsWith(`${field}[`);
}

// A 400 whose data.fields names the given field and no other field.
function expectValidationError(response, field) {
  expect(response.status).toBe(400);
  expectStandardShape(response.body);
  expect(response.body.success).toBe(false);
  expectNonEmptyString(response.body.message);

  const fields = response.body.data.fields;
  const names = Object.keys(fields);
  expect(names.length).toBeGreaterThan(0);
  expect(names.filter((name) => !belongsToField(name, field))).toEqual([]);
  names.forEach((name) => expectNonEmptyString(fields[name]));
}

module.exports = {
  SESSION_COOKIE,
  PASSWORD,
  DEFAULT_MEAL_TIMES,
  validRegistration,
  registerUser,
  userShape,
  sessionCookie,
  expectStandardShape,
  expectNonEmptyString,
  expectError,
  expectValidationError,
};
