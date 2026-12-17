const request = require('supertest');

const app = require('../../src/app');
const User = require('../../src/models/User');
const Habit = require('../../src/models/Habit');
const Reminder = require('../../src/models/Reminder');
const { connectTestDb, clearTestDb, disconnectTestDb } = require('../helpers/testDb');
const {
  registerUser,
  userShape,
  expectStandardShape,
  expectError,
  expectValidationError,
} = require('../helpers/testUsers');
const {
  FITNESS_HABITS,
  FITNESS_REMINDERS,
  SKIN_HAIR_HABITS,
  SKIN_HAIR_REMINDERS,
  storedHabits,
  storedReminders,
} = require('../helpers/presetChecks');

// This file sends no login requests: every user signs in by registering.

// Password hashing is slow on purpose, so allow more than Jest's default 5 seconds.
jest.setTimeout(30000);

beforeAll(connectTestDb, 180000);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

const ONBOARDING = '/api/users/me/onboarding';
const SETTINGS = '/api/users/me';

// Not the defaults, so the tests can tell that the meal times were really saved.
const MEAL_TIMES = { breakfast: '07:30', lunch: '12:30', dinner: '19:45' };

function onboard(agent, profiles, mealTimes = MEAL_TIMES) {
  return agent.put(ONBOARDING).send({ mealTimes, profiles });
}

function saveSettings(agent, body) {
  return agent.patch(SETTINGS).send(body);
}

// A signed-in user for every test.
let agent;
let user;

beforeEach(async () => {
  agent = request.agent(app);
  user = await registerUser(agent);
});

describe('PUT /api/users/me/onboarding', () => {
  test('onboarding creates the right presets for the chosen profiles', async () => {
    const response = await onboard(agent, ['skinHair', 'fitness']);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        user: userShape({
          id: user.id,
          mealTimes: MEAL_TIMES,
          profiles: ['skinHair', 'fitness'],
          onboardingCompleted: true,
        }),
        created: { habits: 3, reminders: 3 },
      },
      message: "You're all set",
    });

    expect(await storedHabits(user.id)).toEqual([...SKIN_HAIR_HABITS, ...FITNESS_HABITS]);
    expect(await storedReminders(user.id)).toEqual([...FITNESS_REMINDERS, ...SKIN_HAIR_REMINDERS]);
    // Nothing was created for anyone else.
    expect(await Habit.countDocuments()).toBe(3);
    expect(await Reminder.countDocuments()).toBe(3);
  });

  test('onboarding saves the meal times, the profiles and onboardingCompleted', async () => {
    await onboard(agent, ['skinHair', 'fitness']);

    const stored = await User.findById(user.id).lean();
    expect(stored.onboardingCompleted).toBe(true);
    expect(stored.profiles).toEqual(['skinHair', 'fitness']);
    expect(stored.mealTimes).toMatchObject(MEAL_TIMES);
    expect([...stored.presetsApplied].sort()).toEqual(['fitness', 'skinHair']);

    const me = await agent.get('/api/auth/me');
    expect(me.body.data.user.onboardingCompleted).toBe(true);
    expect(me.body.data.user.mealTimes).toEqual(MEAL_TIMES);
  });

  test('every preset reminder has a start date written as YYYY-MM-DD', async () => {
    await onboard(agent, ['skinHair', 'fitness']);

    const reminders = await Reminder.find({ user: user.id }).lean();

    expect(reminders).toHaveLength(3);
    reminders.forEach((reminder) => {
      expect(reminder.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });

  test('student and fitness together create only the fitness presets (the API.md example)', async () => {
    const response = await onboard(agent, ['student', 'fitness']);

    expect(response.status).toBe(200);
    expect(response.body.data.created).toEqual({ habits: 2, reminders: 1 });
    expect(await storedHabits(user.id)).toEqual(FITNESS_HABITS);
    expect(await storedReminders(user.id)).toEqual(FITNESS_REMINDERS);
  });

  test('student and medicine create nothing', async () => {
    const response = await onboard(agent, ['student', 'medicine']);

    expect(response.status).toBe(200);
    expect(response.body.data.created).toEqual({ habits: 0, reminders: 0 });
    expect(response.body.data.user.profiles).toEqual(['student', 'medicine']);
    expect(response.body.data.user.onboardingCompleted).toBe(true);
    expect(await Habit.countDocuments()).toBe(0);
    expect(await Reminder.countDocuments()).toBe(0);
  });

  test('an empty list of profiles is allowed and still completes onboarding', async () => {
    const response = await onboard(agent, []);

    expect(response.status).toBe(200);
    expect(response.body.data.created).toEqual({ habits: 0, reminders: 0 });
    expect(response.body.data.user.onboardingCompleted).toBe(true);
    expect(await Habit.countDocuments()).toBe(0);
    expect(await Reminder.countDocuments()).toBe(0);
  });

  test('two PUTs sent at the same moment: one succeeds, one gets 409, presets exist once', async () => {
    const responses = await Promise.all([onboard(agent, ['fitness']), onboard(agent, ['fitness'])]);

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([200, 409]);
    expect(await storedHabits(user.id)).toEqual(FITNESS_HABITS);
    expect(await storedReminders(user.id)).toEqual(FITNESS_REMINDERS);
  });

  test('a second PUT returns 409 and creates nothing more', async () => {
    const first = await onboard(agent, ['fitness']);
    expect(first.status).toBe(200);

    const otherMealTimes = { breakfast: '06:00', lunch: '11:00', dinner: '18:00' };
    const second = await onboard(agent, ['fitness', 'skinHair'], otherMealTimes);

    expectError(second, 409);
    expect(await storedHabits(user.id)).toEqual(FITNESS_HABITS);
    expect(await storedReminders(user.id)).toEqual(FITNESS_REMINDERS);

    // The rejected request changed nothing on the user either.
    const stored = await User.findById(user.id).lean();
    expect(stored.profiles).toEqual(['fitness']);
    expect(stored.mealTimes).toMatchObject(MEAL_TIMES);
  });

  test.each([
    ['a meal time that is not a time', { breakfast: '8am', lunch: '13:00', dinner: '20:00' }],
    ['an hour above 23', { breakfast: '08:00', lunch: '25:00', dinner: '20:00' }],
    ['a minute above 59', { breakfast: '08:00', lunch: '13:00', dinner: '20:60' }],
    ['lunch before breakfast', { breakfast: '13:00', lunch: '08:00', dinner: '20:00' }],
    ['dinner before lunch', { breakfast: '08:00', lunch: '21:00', dinner: '20:00' }],
  ])('onboarding with %s returns 400 and saves nothing', async (_label, mealTimes) => {
    const response = await onboard(agent, ['fitness'], mealTimes);

    expectValidationError(response, 'mealTimes');
    expect(await Habit.countDocuments()).toBe(0);
    expect(await Reminder.countDocuments()).toBe(0);
    const stored = await User.findById(user.id).lean();
    expect(stored.onboardingCompleted).toBe(false);
  });

  test.each([
    ['an unknown profile', ['fitness', 'gamer']],
    ['duplicate profiles', ['fitness', 'fitness']],
    ['profiles that are not a list', 'fitness'],
  ])('onboarding with %s returns 400 and saves nothing', async (_label, profiles) => {
    const response = await onboard(agent, profiles);

    expectValidationError(response, 'profiles');
    expect(await Habit.countDocuments()).toBe(0);
    expect(await Reminder.countDocuments()).toBe(0);
    const stored = await User.findById(user.id).lean();
    expect(stored.onboardingCompleted).toBe(false);
    expect(stored.profiles).toHaveLength(0);
  });

  test('PUT without a session returns 401 and creates nothing', async () => {
    const response = await onboard(request(app), ['fitness']);

    expectError(response, 401);
    expect(await Habit.countDocuments()).toBe(0);
    expect(await Reminder.countDocuments()).toBe(0);
  });
});

describe('PATCH /api/users/me', () => {
  test('saves a setting and leaves the other settings alone', async () => {
    const response = await saveSettings(agent, { attendanceThreshold: 80 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: { user: userShape({ id: user.id, attendanceThreshold: 80 }) },
      message: 'Settings saved',
    });

    const stored = await User.findById(user.id).lean();
    expect(stored.attendanceThreshold).toBe(80);
  });

  test('saves name, time zone and meal times together', async () => {
    const response = await saveSettings(agent, {
      name: 'Asha K',
      timeZone: 'Europe/London',
      mealTimes: MEAL_TIMES,
    });

    expect(response.status).toBe(200);
    expect(response.body.data.user).toEqual(
      userShape({ id: user.id, name: 'Asha K', timeZone: 'Europe/London', mealTimes: MEAL_TIMES }),
    );
  });

  test('turning a profile on later with PATCH creates its presets once', async () => {
    await onboard(agent, []);

    const turnedOn = await saveSettings(agent, { profiles: ['fitness'] });

    expect(turnedOn.status).toBe(200);
    expect(turnedOn.body.message).toBe('Settings saved');
    expect(turnedOn.body.data.user.profiles).toEqual(['fitness']);
    expect(await storedHabits(user.id)).toEqual(FITNESS_HABITS);
    expect(await storedReminders(user.id)).toEqual(FITNESS_REMINDERS);
  });

  test('turning a profile off deletes nothing, and turning it on again does not create its presets twice', async () => {
    await onboard(agent, []);
    await saveSettings(agent, { profiles: ['fitness'] });

    const turnedOff = await saveSettings(agent, { profiles: [] });
    expect(turnedOff.status).toBe(200);
    expect(turnedOff.body.data.user.profiles).toEqual([]);
    expect(await storedHabits(user.id)).toEqual(FITNESS_HABITS);
    expect(await storedReminders(user.id)).toEqual(FITNESS_REMINDERS);

    const turnedOnAgain = await saveSettings(agent, { profiles: ['fitness'] });
    expect(turnedOnAgain.status).toBe(200);
    expect(await storedHabits(user.id)).toEqual(FITNESS_HABITS);
    expect(await storedReminders(user.id)).toEqual(FITNESS_REMINDERS);
  });

  test('a profile chosen at onboarding is not given its presets again by PATCH', async () => {
    await onboard(agent, ['fitness']);

    await saveSettings(agent, { profiles: ['fitness'] });
    await saveSettings(agent, { profiles: [] });
    await saveSettings(agent, { profiles: ['fitness'] });

    expect(await storedHabits(user.id)).toEqual(FITNESS_HABITS);
    expect(await storedReminders(user.id)).toEqual(FITNESS_REMINDERS);
  });

  test('adding a second profile creates only the new profile presets', async () => {
    await onboard(agent, ['fitness']);

    const response = await saveSettings(agent, { profiles: ['fitness', 'skinHair'] });

    expect(response.status).toBe(200);
    expect(await storedHabits(user.id)).toEqual([...SKIN_HAIR_HABITS, ...FITNESS_HABITS]);
    expect(await storedReminders(user.id)).toEqual([...FITNESS_REMINDERS, ...SKIN_HAIR_REMINDERS]);
  });

  test('presets the user deleted do not come back when the profile is turned on again', async () => {
    await onboard(agent, ['fitness']);
    // The user removing their preset habits and reminders, done directly in the database.
    await Habit.deleteMany({ user: user.id });
    await Reminder.deleteMany({ user: user.id });

    await saveSettings(agent, { profiles: [] });
    await saveSettings(agent, { profiles: ['fitness'] });

    expect(await Habit.countDocuments()).toBe(0);
    expect(await Reminder.countDocuments()).toBe(0);
  });

  test('turning student and medicine on with PATCH creates nothing', async () => {
    await onboard(agent, []);

    const response = await saveSettings(agent, { profiles: ['student', 'medicine'] });

    expect(response.status).toBe(200);
    expect(response.body.data.user.profiles).toEqual(['student', 'medicine']);
    expect(await Habit.countDocuments()).toBe(0);
    expect(await Reminder.countDocuments()).toBe(0);
  });

  test('a PATCH that does not mention profiles leaves the profiles and presets alone', async () => {
    await onboard(agent, ['fitness']);

    const response = await saveSettings(agent, { attendanceThreshold: 90 });

    expect(response.status).toBe(200);
    expect(response.body.data.user.profiles).toEqual(['fitness']);
    expect(await storedHabits(user.id)).toEqual(FITNESS_HABITS);
    expect(await storedReminders(user.id)).toEqual(FITNESS_REMINDERS);
  });

  test('a PATCH that does not mention meal times leaves the saved meal times alone', async () => {
    await onboard(agent, []);

    const response = await saveSettings(agent, { name: 'Asha K' });

    expect(response.status).toBe(200);
    expect(response.body.data.user.name).toBe('Asha K');
    expect(response.body.data.user.mealTimes).toEqual(MEAL_TIMES);
  });

  test('two PATCHes turning a profile on at the same moment create its presets once', async () => {
    await onboard(agent, []);

    const responses = await Promise.all([
      saveSettings(agent, { profiles: ['fitness'] }),
      saveSettings(agent, { profiles: ['fitness'] }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(await storedHabits(user.id)).toEqual(FITNESS_HABITS);
    expect(await storedReminders(user.id)).toEqual(FITNESS_REMINDERS);
  });

  test('a PATCH with only one meal time returns 400 and changes nothing', async () => {
    await onboard(agent, []);

    const response = await saveSettings(agent, { mealTimes: { lunch: '14:00' } });

    expectValidationError(response, 'mealTimes');
    const me = await agent.get('/api/auth/me');
    expect(me.body.data.user.mealTimes).toEqual(MEAL_TIMES);
  });

  test.each([[0], [101], [50.5]])(
    'attendanceThreshold %p returns 400 and the saved value stays 75',
    async (attendanceThreshold) => {
      const response = await saveSettings(agent, { attendanceThreshold });

      expectValidationError(response, 'attendanceThreshold');
      const stored = await User.findById(user.id).lean();
      expect(stored.attendanceThreshold).toBe(75);
    },
  );

  test.each([[1], [100]])('attendanceThreshold %p is accepted', async (attendanceThreshold) => {
    const response = await saveSettings(agent, { attendanceThreshold });

    expect(response.status).toBe(200);
    expect(response.body.data.user.attendanceThreshold).toBe(attendanceThreshold);
  });

  test.each([
    ['an empty name', 'name', ''],
    ['a name of 81 characters', 'name', 'a'.repeat(81)],
    ['an invalid time zone', 'timeZone', 'Mars/Olympus_Mons'],
    ['an unknown profile', 'profiles', ['gamer']],
    ['duplicate profiles', 'profiles', ['student', 'student']],
    [
      'meal times out of order',
      'mealTimes',
      { breakfast: '13:00', lunch: '08:00', dinner: '20:00' },
    ],
    [
      'a meal time that is not HH:mm',
      'mealTimes',
      { breakfast: '08:00', lunch: 'noon', dinner: '20:00' },
    ],
  ])('PATCH with %s returns 400 and changes nothing', async (_label, field, value) => {
    const before = await User.findById(user.id).lean();

    const response = await saveSettings(agent, { [field]: value });

    expectValidationError(response, field);
    expect(await User.findById(user.id).lean()).toEqual(before);
    expect(await Habit.countDocuments()).toBe(0);
  });

  test('PATCH without a session returns 401', async () => {
    const response = await saveSettings(request(app), { attendanceThreshold: 80 });

    expectError(response, 401);
    expectStandardShape(response.body);
    const stored = await User.findById(user.id).lean();
    expect(stored.attendanceThreshold).toBe(75);
  });
});
