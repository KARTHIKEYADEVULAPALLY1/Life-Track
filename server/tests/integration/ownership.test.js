const request = require('supertest');

const app = require('../../src/app');
const User = require('../../src/models/User');
const Habit = require('../../src/models/Habit');
const Reminder = require('../../src/models/Reminder');
const { connectTestDb, clearTestDb, disconnectTestDb } = require('../helpers/testDb');
const { registerUser, userShape } = require('../helpers/testUsers');
const {
  FITNESS_HABITS,
  FITNESS_REMINDERS,
  SKIN_HAIR_HABITS,
  SKIN_HAIR_REMINDERS,
  storedHabits,
  storedReminders,
} = require('../helpers/presetChecks');

// This file sends no login requests: both users sign in by registering.

// Password hashing is slow on purpose, so allow more than Jest's default 5 seconds.
jest.setTimeout(30000);

beforeAll(connectTestDb, 180000);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

const MEAL_TIMES = { breakfast: '08:00', lunch: '13:00', dinner: '20:00' };

// The whole stored user, password hash included, to prove that nothing at all changed.
function storedUser(userId) {
  return User.findById(userId).select('+passwordHash').lean();
}

// Two signed-in users, each with their own agent and so their own cookie.
let agentA;
let agentB;
let userA;
let userB;

beforeEach(async () => {
  agentA = request.agent(app);
  agentB = request.agent(app);
  userA = await registerUser(agentA, { name: 'Asha', email: 'asha@example.com' });
  userB = await registerUser(agentB, { name: 'Bala', email: 'bala@example.com' });
});

describe('user A cannot read user B data', () => {
  test("A's /me returns only A, and B's /me returns only B", async () => {
    const meA = await agentA.get('/api/auth/me');
    const meB = await agentB.get('/api/auth/me');

    expect(meA.body.data).toEqual({ user: userShape({ id: userA.id }) });
    expect(meB.body.data).toEqual({
      user: userShape({ id: userB.id, name: 'Bala', email: 'bala@example.com' }),
    });
    expect(JSON.stringify(meA.body)).not.toContain(userB.id);
    expect(JSON.stringify(meA.body)).not.toContain('bala@example.com');
  });

  test('a user id in the query string does not change whose data /me returns', async () => {
    const response = await agentA.get('/api/auth/me').query({ user: userB.id, id: userB.id });

    expect(response.status).toBe(200);
    expect(response.body.data.user.id).toBe(userA.id);
    expect(response.body.data.user.email).toBe('asha@example.com');
  });
});

describe('user A cannot change user B data', () => {
  test("A's PATCH changes only A; B is unchanged in the database", async () => {
    const before = await storedUser(userB.id);

    const response = await agentA
      .patch('/api/users/me')
      .send({ name: 'Asha Changed', attendanceThreshold: 90 });

    expect(response.status).toBe(200);
    expect(response.body.data.user.id).toBe(userA.id);

    const storedA = await storedUser(userA.id);
    expect(storedA.name).toBe('Asha Changed');
    expect(storedA.attendanceThreshold).toBe(90);
    expect(await storedUser(userB.id)).toEqual(before);
  });

  test("B's onboarding presets all carry B's user id and none carry A's", async () => {
    const response = await agentB
      .put('/api/users/me/onboarding')
      .send({ mealTimes: MEAL_TIMES, profiles: ['skinHair', 'fitness'] });
    expect(response.status).toBe(200);

    const habits = await Habit.find().lean();
    const reminders = await Reminder.find().lean();

    expect(habits).toHaveLength(3);
    expect(reminders).toHaveLength(3);
    habits.forEach((habit) => expect(String(habit.user)).toBe(userB.id));
    reminders.forEach((reminder) => expect(String(reminder.user)).toBe(userB.id));
    expect(await Habit.countDocuments({ user: userA.id })).toBe(0);
    expect(await Reminder.countDocuments({ user: userA.id })).toBe(0);

    // A was not onboarded by B's request.
    const storedA = await storedUser(userA.id);
    expect(storedA.onboardingCompleted).toBe(false);
    expect(storedA.profiles).toHaveLength(0);
  });

  test('each user gets their own presets when both onboard', async () => {
    await agentB
      .put('/api/users/me/onboarding')
      .send({ mealTimes: MEAL_TIMES, profiles: ['skinHair'] });
    await agentA
      .put('/api/users/me/onboarding')
      .send({ mealTimes: MEAL_TIMES, profiles: ['fitness'] });

    expect(await storedHabits(userA.id)).toEqual(FITNESS_HABITS);
    expect(await storedReminders(userA.id)).toEqual(FITNESS_REMINDERS);
    expect(await storedHabits(userB.id)).toEqual(SKIN_HAIR_HABITS);
    expect(await storedReminders(userB.id)).toEqual(SKIN_HAIR_REMINDERS);
  });

  test("a user id in A's onboarding body is ignored: the presets go to A", async () => {
    const before = await storedUser(userB.id);

    const response = await agentA.put('/api/users/me/onboarding').send({
      user: userB.id,
      id: userB.id,
      _id: userB.id,
      mealTimes: MEAL_TIMES,
      profiles: ['fitness'],
    });

    expect(response.status).toBe(200);
    expect(response.body.data.user.id).toBe(userA.id);
    expect(await storedHabits(userA.id)).toEqual(FITNESS_HABITS);
    expect(await Habit.countDocuments({ user: userB.id })).toBe(0);
    expect(await Reminder.countDocuments({ user: userB.id })).toBe(0);
    expect(await storedUser(userB.id)).toEqual(before);
  });
});

describe("protected fields in A's PATCH body are ignored", () => {
  const protectedFields = () => ({
    user: userB.id,
    id: userB.id,
    _id: userB.id,
    email: 'taken-over@example.com',
    passwordHash: 'not-a-real-hash',
    presetsApplied: ['fitness', 'skinHair'],
    onboardingCompleted: true,
    ageAnsweredAt: '2000-01-01T00:00:00.000Z',
    isAdult: false,
  });

  test('user, id and _id cannot be used to act as B', async () => {
    const before = await storedUser(userB.id);

    const response = await agentA
      .patch('/api/users/me')
      .send({ ...protectedFields(), name: 'Asha Changed' });

    expect(response.status).toBe(200);
    expect(response.body.data.user.id).toBe(userA.id);
    expect(response.body.data.user.name).toBe('Asha Changed');
    expect(await storedUser(userB.id)).toEqual(before);
    expect(await User.countDocuments()).toBe(2);
  });

  test('email, passwordHash, presetsApplied, onboardingCompleted, isAdult and ageAnsweredAt stay as they were', async () => {
    const before = await storedUser(userA.id);

    const response = await agentA
      .patch('/api/users/me')
      .send({ ...protectedFields(), name: 'Asha Changed' });

    expect(response.status).toBe(200);
    expect(response.body.data.user.email).toBe('asha@example.com');
    expect(response.body.data.user.onboardingCompleted).toBe(false);

    const after = await storedUser(userA.id);
    expect(String(after._id)).toBe(userA.id);
    expect(after.name).toBe('Asha Changed'); // the one allowed field was saved
    expect(after.email).toBe(before.email);
    expect(after.passwordHash).toBe(before.passwordHash);
    expect(after.presetsApplied).toEqual(before.presetsApplied);
    expect(after.onboardingCompleted).toBe(false);
    expect(after.isAdult).toBe(true);
    expect(after.ageAnsweredAt).toEqual(before.ageAnsweredAt);
  });

  test('a faked presetsApplied does not stop the real presets being created', async () => {
    await agentA.patch('/api/users/me').send({ presetsApplied: ['fitness'] });

    const response = await agentA.patch('/api/users/me').send({ profiles: ['fitness'] });

    expect(response.status).toBe(200);
    expect(await storedHabits(userA.id)).toEqual(FITNESS_HABITS);
    expect(await storedReminders(userA.id)).toEqual(FITNESS_REMINDERS);
  });
});
