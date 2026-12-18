const request = require('supertest');

const app = require('../../src/app');
const Habit = require('../../src/models/Habit');
const HabitLog = require('../../src/models/HabitLog');
const { addDays, todayInTimeZone } = require('../../src/utils/dates');
const { connectTestDb, clearTestDb, disconnectTestDb } = require('../helpers/testDb');
const {
  registerUser,
  expectError,
  expectStandardShape,
  expectValidationError,
} = require('../helpers/testUsers');

// This file sends no login requests: both users sign in by registering.

// Password hashing is slow on purpose, so allow more than Jest's default 5 seconds.
jest.setTimeout(30000);

beforeAll(connectTestDb, 180000);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

const HABITS = '/api/habits';

// The test users live in Asia/Kolkata (see testUsers.js), so "today" is worked out there.
const TODAY = () => todayInTimeZone('Asia/Kolkata');
const DAYS_AGO = (n) => addDays(TODAY(), -n);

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

async function createHabit(agent, overrides = {}) {
  const response = await agent
    .post(HABITS)
    .send({ name: 'Water', unit: 'glasses', dailyTarget: 8, ...overrides });
  if (response.status !== 201) {
    throw new Error(`Test setup failed: create habit returned ${response.status}`);
  }
  return response.body.data.habit;
}

// Writes a log straight into the database, for days other than today.
function seedLog(user, habit, date, count) {
  return HabitLog.create({ user: user.id, habit: habit.id, date, count });
}

function logOf(habit) {
  return HabitLog.find({ habit: habit.id }).sort({ date: 1 }).lean();
}

describe('every habit endpoint needs a signed-in user', () => {
  const someId = '66a1000000000000000000a1';

  test.each([
    ['GET', HABITS],
    ['POST', HABITS],
    ['PATCH', `${HABITS}/${someId}`],
    ['DELETE', `${HABITS}/${someId}`],
    ['POST', `${HABITS}/${someId}/logs`],
    ['PUT', `${HABITS}/${someId}/logs/2026-12-17`],
  ])('%s %s without a session returns 401', async (method, path) => {
    const response = await request(app)[method.toLowerCase()](path).send({});

    expectError(response, 401);
  });
});

describe('POST /api/habits', () => {
  test('creates a habit: 201 and the habit in the API.md shape', async () => {
    const response = await agentA
      .post(HABITS)
      .send({ name: 'Water', unit: 'glasses', dailyTarget: 8 });

    expect(response.status).toBe(201);
    expectStandardShape(response.body);
    expect(response.body.message).toBe('Habit created');
    expect(response.body.data).toEqual({
      habit: {
        id: expect.stringMatching(/^[0-9a-f]{24}$/),
        name: 'Water',
        unit: 'glasses',
        dailyTarget: 8,
        active: true,
        count: 0,
        targetMet: false,
        streak: 0,
      },
    });
  });

  test('trims the name and unit, and accepts a decimal target', async () => {
    const response = await agentA
      .post(HABITS)
      .send({ name: '  Walk  ', unit: ' km ', dailyTarget: 2.5 });

    expect(response.status).toBe(201);
    expect(response.body.data.habit).toMatchObject({ name: 'Walk', unit: 'km', dailyTarget: 2.5 });
  });

  test('the habit belongs to the signed-in user, even if the body names another user', async () => {
    const response = await agentA
      .post(HABITS)
      .send({ name: 'Water', unit: 'glasses', dailyTarget: 8, user: userB.id, active: false });

    expect(response.status).toBe(201);
    const stored = await Habit.findById(response.body.data.habit.id).lean();
    expect(String(stored.user)).toBe(userA.id);
    expect(stored.active).toBe(true);
  });

  test.each([
    ['a missing name', 'name', undefined],
    ['a blank name', 'name', '   '],
    ['a name of 61 characters', 'name', 'a'.repeat(61)],
    ['a name that is not text', 'name', 5],
    ['a missing unit', 'unit', undefined],
    ['a unit of 21 characters', 'unit', 'a'.repeat(21)],
    ['a target of 0', 'dailyTarget', 0],
    ['a negative target', 'dailyTarget', -1],
    ['a target above 10000', 'dailyTarget', 10001],
    ['a target written as text', 'dailyTarget', '8'],
    ['a missing target', 'dailyTarget', undefined],
  ])('%s returns 400 naming the field', async (_label, field, value) => {
    const body = { name: 'Water', unit: 'glasses', dailyTarget: 8, [field]: value };

    const response = await agentA.post(HABITS).send(body);

    expectValidationError(response, field);
    expect(await Habit.countDocuments()).toBe(0);
  });

  test('accepts the longest allowed values', async () => {
    const response = await agentA
      .post(HABITS)
      .send({ name: 'a'.repeat(60), unit: 'b'.repeat(20), dailyTarget: 10000 });

    expect(response.status).toBe(201);
  });
});

describe('GET /api/habits', () => {
  test('a user with no habits gets an empty list and today as the date', async () => {
    const response = await agentA.get(HABITS);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ date: TODAY(), habits: [] });
  });

  test('lists active habits in the order they were created, with count 0 and streak 0', async () => {
    const water = await createHabit(agentA, { name: 'Water' });
    const walk = await createHabit(agentA, { name: 'Walk', unit: 'km', dailyTarget: 3 });

    const response = await agentA.get(HABITS);

    expect(response.status).toBe(200);
    expect(response.body.data.habits).toEqual([water, walk]);
  });

  test("never lists another user's habits", async () => {
    await createHabit(agentA, { name: 'Water' });
    await createHabit(agentB, { name: 'Walk' });

    const response = await agentA.get(HABITS);

    expect(response.body.data.habits.map((habit) => habit.name)).toEqual(['Water']);
    expect(JSON.stringify(response.body)).not.toContain(userB.id);
  });

  test("returns today's count, whether the target is met, and the streak from earlier days", async () => {
    const water = await createHabit(agentA);
    await seedLog(userA, water, DAYS_AGO(3), 8);
    await seedLog(userA, water, DAYS_AGO(2), 9);
    await seedLog(userA, water, DAYS_AGO(1), 8);
    await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 5 });

    const response = await agentA.get(HABITS);

    // Today (5 of 8) is not met yet, so the streak counts back from yesterday.
    expect(response.body.data.habits).toEqual([
      { ...water, count: 5, targetMet: false, streak: 3 },
    ]);
  });

  test('a streak that includes today once the target is met', async () => {
    const water = await createHabit(agentA);
    await seedLog(userA, water, DAYS_AGO(1), 8);
    await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 8 });

    const response = await agentA.get(HABITS);

    expect(response.body.data.habits[0]).toMatchObject({ count: 8, targetMet: true, streak: 2 });
  });

  test('?date shows that day: its count, and the streak ending then', async () => {
    const water = await createHabit(agentA);
    await seedLog(userA, water, DAYS_AGO(3), 8);
    await seedLog(userA, water, DAYS_AGO(2), 8);
    await seedLog(userA, water, DAYS_AGO(1), 2);

    const response = await agentA.get(`${HABITS}?date=${DAYS_AGO(2)}`);

    expect(response.status).toBe(200);
    expect(response.body.data.date).toBe(DAYS_AGO(2));
    expect(response.body.data.habits[0]).toMatchObject({ count: 8, targetMet: true, streak: 2 });
  });

  test('switched-off habits are hidden unless ?includeInactive=true', async () => {
    const water = await createHabit(agentA, { name: 'Water' });
    await createHabit(agentA, { name: 'Walk' });
    await agentA.patch(`${HABITS}/${water.id}`).send({ active: false });

    const normal = await agentA.get(HABITS);
    const all = await agentA.get(`${HABITS}?includeInactive=true`);

    expect(normal.body.data.habits.map((habit) => habit.name)).toEqual(['Walk']);
    expect(all.body.data.habits.map((habit) => habit.name)).toEqual(['Water', 'Walk']);
    expect(all.body.data.habits[0].active).toBe(false);
  });

  test.each([
    ['a date in the future', () => addDays(TODAY(), 1), 'date'],
    ['a date that does not exist', () => '2026-02-30', 'date'],
    ['text that is not a date', () => 'yesterday', 'date'],
  ])('%s returns 400 naming date', async (_label, makeDate, field) => {
    const response = await agentA.get(`${HABITS}?date=${makeDate()}`);

    expectValidationError(response, field);
  });

  test('a bad includeInactive returns 400', async () => {
    const response = await agentA.get(`${HABITS}?includeInactive=maybe`);

    expectValidationError(response, 'includeInactive');
  });
});

describe('PATCH /api/habits/:id', () => {
  test('changes only the fields sent', async () => {
    const water = await createHabit(agentA);

    const response = await agentA.patch(`${HABITS}/${water.id}`).send({ dailyTarget: 10 });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Habit updated');
    expect(response.body.data).toEqual({ habit: { ...water, dailyTarget: 10 } });
  });

  test('can rename, change the unit and switch a habit off', async () => {
    const water = await createHabit(agentA);

    const response = await agentA
      .patch(`${HABITS}/${water.id}`)
      .send({ name: 'Hydration', unit: 'cups', active: false });

    expect(response.body.data.habit).toMatchObject({
      name: 'Hydration',
      unit: 'cups',
      active: false,
    });
  });

  test("the response carries today's count and the streak", async () => {
    const water = await createHabit(agentA);
    await seedLog(userA, water, DAYS_AGO(1), 8);
    await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 3 });

    const response = await agentA.patch(`${HABITS}/${water.id}`).send({ name: 'Water!' });

    expect(response.body.data.habit).toMatchObject({ count: 3, streak: 1 });
  });

  test('ignores user and other fields the client may not set', async () => {
    const water = await createHabit(agentA);

    const response = await agentA
      .patch(`${HABITS}/${water.id}`)
      .send({ user: userB.id, name: 'Water 2' });

    expect(response.status).toBe(200);
    const stored = await Habit.findById(water.id).lean();
    expect(String(stored.user)).toBe(userA.id);
    expect(stored.name).toBe('Water 2');
  });

  test.each([
    ['a blank name', { name: '  ' }, 'name'],
    ['a name of 61 characters', { name: 'a'.repeat(61) }, 'name'],
    ['a unit of 21 characters', { unit: 'a'.repeat(21) }, 'unit'],
    ['a target of 0', { dailyTarget: 0 }, 'dailyTarget'],
    ['a target above 10000', { dailyTarget: 10001 }, 'dailyTarget'],
    ['active written as text', { active: 'false' }, 'active'],
  ])('%s returns 400 and changes nothing', async (_label, body, field) => {
    const water = await createHabit(agentA);

    const response = await agentA.patch(`${HABITS}/${water.id}`).send(body);

    expectValidationError(response, field);
    const stored = await Habit.findById(water.id).lean();
    expect(stored).toMatchObject({ name: 'Water', unit: 'glasses', dailyTarget: 8, active: true });
  });
});

describe('DELETE /api/habits/:id', () => {
  test('deletes the habit and all its logs, and leaves other habits alone', async () => {
    const water = await createHabit(agentA, { name: 'Water' });
    const walk = await createHabit(agentA, { name: 'Walk' });
    await seedLog(userA, water, DAYS_AGO(1), 8);
    await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 1 });
    await agentA.post(`${HABITS}/${walk.id}/logs`).send({ delta: 1 });

    const response = await agentA.delete(`${HABITS}/${water.id}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, data: null, message: 'Habit deleted' });
    expect(await Habit.findById(water.id)).toBeNull();
    expect(await logOf(water)).toHaveLength(0);
    expect(await logOf(walk)).toHaveLength(1);
    expect(await Habit.findById(walk.id)).not.toBeNull();
  });

  test('deleting the same habit twice returns 404 the second time', async () => {
    const water = await createHabit(agentA);
    await agentA.delete(`${HABITS}/${water.id}`);

    const response = await agentA.delete(`${HABITS}/${water.id}`);

    expectError(response, 404);
  });
});

describe('POST /api/habits/:id/logs', () => {
  test('the first tap creates the log for today', async () => {
    const water = await createHabit(agentA);

    const response = await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 1 });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Logged');
    expect(response.body.data).toEqual({
      habitId: water.id,
      date: TODAY(),
      count: 1,
      dailyTarget: 8,
      targetMet: false,
      streak: 0,
    });

    const stored = await logOf(water);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ date: TODAY(), count: 1 });
    expect(String(stored[0].user)).toBe(userA.id);
  });

  test('later taps add to the same log: one document per habit per day', async () => {
    const water = await createHabit(agentA);

    await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 1 });
    await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 1 });
    const response = await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 3 });

    expect(response.body.data.count).toBe(5);
    expect(await logOf(water)).toHaveLength(1);
  });

  test('reaching the target sets targetMet and starts the streak', async () => {
    const water = await createHabit(agentA);
    await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 7 });

    const response = await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 1 });

    expect(response.body.data).toMatchObject({ count: 8, targetMet: true, streak: 1 });
  });

  test('Undo: the opposite delta takes the count back', async () => {
    const water = await createHabit(agentA);
    await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 1 });

    const response = await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: -1 });

    expect(response.body.data.count).toBe(0);
  });

  test('the count never goes below 0', async () => {
    const water = await createHabit(agentA);
    await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 2 });

    const response = await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: -5 });

    expect(response.body.data.count).toBe(0);
    expect((await logOf(water))[0].count).toBe(0);
  });

  test('a negative delta on a day with no log creates nothing below 0', async () => {
    const water = await createHabit(agentA);

    const response = await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: -1 });

    expect(response.body.data.count).toBe(0);
  });

  test('the count never goes above 100000', async () => {
    const water = await createHabit(agentA);
    await agentA.put(`${HABITS}/${water.id}/logs/${TODAY()}`).send({ count: 99999 });

    const response = await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 1000 });

    expect(response.body.data.count).toBe(100000);
  });

  test('taps sent at the same moment are all counted', async () => {
    const water = await createHabit(agentA);

    const responses = await Promise.all(
      Array.from({ length: 6 }, () => agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 1 })),
    );

    expect(responses.map((response) => response.status)).toEqual([200, 200, 200, 200, 200, 200]);
    const stored = await logOf(water);
    expect(stored).toHaveLength(1);
    expect(stored[0].count).toBe(6);
  });

  test.each([
    ['a delta of 0', 0],
    ['a delta above 1000', 1001],
    ['a delta below -1000', -1001],
    ['a delta written as text', '1'],
    ['a missing delta', undefined],
    ['a null delta', null],
  ])('%s returns 400 naming delta and logs nothing', async (_label, delta) => {
    const water = await createHabit(agentA);

    const response = await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta });

    expectValidationError(response, 'delta');
    expect(await logOf(water)).toHaveLength(0);
  });

  test('accepts the largest allowed deltas and a decimal delta', async () => {
    const water = await createHabit(agentA);

    expect((await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 1000 })).status).toBe(
      200,
    );
    expect((await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: -1000 })).status).toBe(
      200,
    );
    const decimal = await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 0.5 });
    expect(decimal.body.data.count).toBe(0.5);
  });
});

describe('PUT /api/habits/:id/logs/:date', () => {
  test("sets today's exact count, replacing what was there", async () => {
    const water = await createHabit(agentA);
    await agentA.post(`${HABITS}/${water.id}/logs`).send({ delta: 7 });

    const response = await agentA.put(`${HABITS}/${water.id}/logs/${TODAY()}`).send({ count: 4 });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Log updated');
    expect(response.body.data).toEqual({
      habitId: water.id,
      date: TODAY(),
      count: 4,
      dailyTarget: 8,
      targetMet: false,
      streak: 0,
    });
    expect(await logOf(water)).toHaveLength(1);
  });

  test('creates the log when the day had none, and a count of 0 is allowed', async () => {
    const water = await createHabit(agentA);

    const response = await agentA
      .put(`${HABITS}/${water.id}/logs/${DAYS_AGO(2)}`)
      .send({ count: 0 });

    expect(response.status).toBe(200);
    const stored = await logOf(water);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ date: DAYS_AGO(2), count: 0 });
  });

  test('correcting a past day changes the streak', async () => {
    const water = await createHabit(agentA);
    await seedLog(userA, water, DAYS_AGO(3), 8);
    await seedLog(userA, water, DAYS_AGO(1), 8); // DAYS_AGO(2) is missing: streak is 1

    const before = await agentA.get(HABITS);
    expect(before.body.data.habits[0].streak).toBe(1);

    const response = await agentA
      .put(`${HABITS}/${water.id}/logs/${DAYS_AGO(2)}`)
      .send({ count: 8 });

    expect(response.body.data.streak).toBe(3);
  });

  test('a date in the future returns 400 naming date and saves nothing', async () => {
    const water = await createHabit(agentA);

    const response = await agentA
      .put(`${HABITS}/${water.id}/logs/${addDays(TODAY(), 1)}`)
      .send({ count: 3 });

    expectValidationError(response, 'date');
    expect(await logOf(water)).toHaveLength(0);
  });

  test.each([
    ['a date that does not exist', '2026-02-30'],
    ['text that is not a date', 'yesterday'],
  ])('%s returns 400 naming date', async (_label, date) => {
    const water = await createHabit(agentA);

    const response = await agentA.put(`${HABITS}/${water.id}/logs/${date}`).send({ count: 3 });

    expectValidationError(response, 'date');
  });

  test.each([
    ['a negative count', -1],
    ['a count above 100000', 100001],
    ['a count written as text', '4'],
    ['a missing count', undefined],
  ])('%s returns 400 naming count', async (_label, count) => {
    const water = await createHabit(agentA);

    const response = await agentA.put(`${HABITS}/${water.id}/logs/${TODAY()}`).send({ count });

    expectValidationError(response, 'count');
  });
});

describe("another user's habit is a 404 and is never changed", () => {
  let waterOfA;

  beforeEach(async () => {
    waterOfA = await createHabit(agentA);
    await agentA.post(`${HABITS}/${waterOfA.id}/logs`).send({ delta: 2 });
  });

  async function expectUntouched() {
    const habit = await Habit.findById(waterOfA.id).lean();
    expect(habit).toMatchObject({ name: 'Water', unit: 'glasses', dailyTarget: 8, active: true });
    const logs = await logOf(waterOfA);
    expect(logs).toHaveLength(1);
    expect(logs[0].count).toBe(2);
  }

  test("B cannot change A's habit", async () => {
    const response = await agentB.patch(`${HABITS}/${waterOfA.id}`).send({ name: 'Hacked' });

    expectError(response, 404);
    expect(response.body.message).toBe('Habit not found');
    await expectUntouched();
  });

  test("B cannot delete A's habit", async () => {
    const response = await agentB.delete(`${HABITS}/${waterOfA.id}`);

    expectError(response, 404);
    await expectUntouched();
  });

  test("B cannot log to A's habit", async () => {
    const response = await agentB.post(`${HABITS}/${waterOfA.id}/logs`).send({ delta: 1 });

    expectError(response, 404);
    await expectUntouched();
  });

  test("B cannot set a count on A's habit", async () => {
    const response = await agentB
      .put(`${HABITS}/${waterOfA.id}/logs/${TODAY()}`)
      .send({ count: 99 });

    expectError(response, 404);
    await expectUntouched();
  });

  test('a habit that does not exist gives the same 404 as one owned by someone else', async () => {
    const mine = await agentB.patch(`${HABITS}/${waterOfA.id}`).send({ name: 'x' });
    const missing = await agentB.patch(`${HABITS}/66a1000000000000000000a1`).send({ name: 'x' });

    expect(mine.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(mine.body).toEqual(missing.body);
  });

  test('an id that is not a valid id returns 400 naming id', async () => {
    const response = await agentA.delete(`${HABITS}/not-an-id`);

    expectValidationError(response, 'id');
  });

  test("B's list does not show A's habit or logs", async () => {
    const response = await agentB.get(HABITS);

    expect(response.body.data.habits).toEqual([]);
  });
});
