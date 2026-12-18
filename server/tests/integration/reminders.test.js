const request = require('supertest');
const { DateTime } = require('luxon');

const app = require('../../src/app');
const Reminder = require('../../src/models/Reminder');
const ReminderEvent = require('../../src/models/ReminderEvent');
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

const REMINDERS = '/api/reminders';
const ZONE = 'Asia/Kolkata'; // the zone of every test user (see testUsers.js)

const TODAY = () => todayInTimeZone(ZONE);
const DAYS_AGO = (n) => addDays(TODAY(), -n);
const DAYS_AHEAD = (n) => addDays(TODAY(), n);

// The UTC moment of a local clock time on a local date, as the API writes it.
function moment(date, time) {
  return DateTime.fromISO(`${date}T${time}`, { zone: ZONE }).toUTC().toISO();
}

let agentA;
let agentB;

beforeEach(async () => {
  agentA = request.agent(app);
  agentB = request.agent(app);
  await registerUser(agentA, { name: 'Asha', email: 'asha@example.com' });
  await registerUser(agentB, { name: 'Bala', email: 'bala@example.com' });
});

const gymBody = (overrides = {}) => ({
  title: 'Gym',
  category: 'gym',
  type: 'recurring',
  timesOfDay: ['18:00'],
  daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
  startDate: DAYS_AGO(10),
  ...overrides,
});

const medicineBody = (overrides = {}) => ({
  title: 'Paracetamol',
  category: 'medicine',
  type: 'recurring',
  timesOfDay: ['08:30', '20:30'],
  daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
  startDate: DAYS_AGO(10),
  medicine: { dose: '500 mg', tabletsPerIntake: 1, stockCount: 10, stockWarningDays: 3 },
  ...overrides,
});

// Creates a reminder through the API, then moves its creation back in time so that
// yesterday's occurrences exist (nothing is generated before a reminder was created).
async function createReminder(agent, body = gymBody()) {
  const response = await agent.post(REMINDERS).send(body);
  if (response.status !== 201) {
    throw new Error(`Test setup failed: create reminder returned ${response.status}`);
  }
  const reminder = response.body.data.reminder;
  const longAgo = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
  await Reminder.updateOne(
    { _id: reminder.id },
    { createdAt: longAgo, updatedAt: longAgo },
    // createdAt cannot normally be changed, so this asks for it explicitly.
    { timestamps: false, overwriteImmutable: true },
  );
  return reminder;
}

function mark(agent, reminder, scheduledAt, status) {
  return agent.put(`${REMINDERS}/${reminder.id}/events`).send({ scheduledAt, status });
}

describe('every reminder endpoint needs a signed-in user', () => {
  const someId = '66b2000000000000000000b1';

  test.each([
    ['GET', REMINDERS],
    ['POST', REMINDERS],
    ['GET', `${REMINDERS}/occurrences`],
    ['GET', `${REMINDERS}/${someId}`],
    ['PATCH', `${REMINDERS}/${someId}`],
    ['DELETE', `${REMINDERS}/${someId}`],
    ['PUT', `${REMINDERS}/${someId}/events`],
    ['GET', `${REMINDERS}/${someId}/ics`],
  ])('%s %s returns 401 without a session', async (method, path) => {
    const response = await request(app)[method.toLowerCase()](path).send({});
    expectError(response, 401);
  });
});

describe('POST /api/reminders', () => {
  test('creates a recurring reminder; medicine and stock are null for other categories', async () => {
    const response = await agentA.post(REMINDERS).send(gymBody({ notes: 'Leg day' }));

    expect(response.status).toBe(201);
    expectStandardShape(response.body);
    expect(response.body.message).toBe('Reminder created');
    expect(response.body.data.reminder).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{24}$/),
      title: 'Gym',
      category: 'gym',
      type: 'recurring',
      timesOfDay: ['18:00'],
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      startDate: DAYS_AGO(10),
      endDate: null,
      oneTimeAt: null,
      notes: 'Leg day',
      medicine: null,
      stock: null,
    });
  });

  test('creates a one-time reminder', async () => {
    const oneTimeAt = moment(DAYS_AHEAD(2), '14:30');
    const response = await agentA.post(REMINDERS).send({
      title: 'Dentist',
      category: 'booking',
      type: 'oneTime',
      oneTimeAt,
    });

    expect(response.status).toBe(201);
    expect(response.body.data.reminder).toMatchObject({
      type: 'oneTime',
      timesOfDay: [],
      daysOfWeek: [],
      startDate: null,
      oneTimeAt,
    });
  });

  test('a medicine reminder returns its stock; without a stock count stock is null', async () => {
    const withStock = await agentA.post(REMINDERS).send(medicineBody());
    expect(withStock.body.data.reminder.stock).toEqual({ current: 10, daysLeft: 5, low: false });
    expect(withStock.body.data.reminder.medicine).toEqual({
      dose: '500 mg',
      tabletsPerIntake: 1,
      stockCount: 10,
      stockWarningDays: 3,
    });

    const withoutStock = await agentA
      .post(REMINDERS)
      .send(medicineBody({ medicine: { dose: '5 ml' } }));
    expect(withoutStock.status).toBe(201);
    expect(withoutStock.body.data.reminder.stock).toBeNull();
  });

  test('the server stores the stock date and the owner, not the client', async () => {
    const response = await agentA
      .post(REMINDERS)
      .send(medicineBody({ user: '66b2000000000000000000b1' }));
    const stored = await Reminder.findById(response.body.data.reminder.id).lean();
    expect(stored.medicine.stockSetAt).toBeInstanceOf(Date);
    expect(String(stored.user)).not.toBe('66b2000000000000000000b1');
  });

  test.each([
    ['title', { title: '' }],
    ['title', { title: 'x'.repeat(81) }],
    ['category', { category: 'sport' }],
    ['type', { type: 'weekly' }],
    ['timesOfDay', { timesOfDay: [] }],
    ['timesOfDay', { timesOfDay: ['08:30', '08:30'] }],
    ['timesOfDay', { timesOfDay: ['25:00'] }],
    ['timesOfDay', { timesOfDay: ['01:00', '02:00', '03:00', '04:00', '05:00', '06:00', '07:00'] }],
    ['daysOfWeek', { daysOfWeek: [] }],
    ['daysOfWeek', { daysOfWeek: [7] }],
    ['daysOfWeek', { daysOfWeek: [1, 1] }],
    ['startDate', { startDate: '2026-02-30' }],
    ['startDate', { startDate: undefined }],
    ['endDate', { endDate: addDays(DAYS_AGO(10), -1) }],
    ['notes', { notes: 'x'.repeat(501) }],
    ['medicine', { medicine: { dose: 'a pill' } }], // not allowed for a gym reminder
  ])('rejects a bad %s', async (field, overrides) => {
    const response = await agentA.post(REMINDERS).send(gymBody(overrides));
    expectValidationError(response, field);
  });

  test('a one-time reminder needs a date and time with an offset', async () => {
    const base = { title: 'Dentist', category: 'booking', type: 'oneTime' };
    expectValidationError(await agentA.post(REMINDERS).send(base), 'oneTimeAt');
    expectValidationError(
      await agentA.post(REMINDERS).send({ ...base, oneTimeAt: '2026-12-20T14:30:00' }),
      'oneTimeAt',
    );
  });

  test.each([
    ['medicine', { medicine: undefined }],
    ['medicine.dose', { medicine: { dose: 'x'.repeat(41) } }],
    ['medicine.tabletsPerIntake', { medicine: { tabletsPerIntake: 0.1 } }],
    ['medicine.tabletsPerIntake', { medicine: { tabletsPerIntake: 21 } }],
    ['medicine.stockCount', { medicine: { stockCount: -1 } }],
    ['medicine.stockCount', { medicine: { stockCount: 10001 } }],
    ['medicine.stockWarningDays', { medicine: { stockWarningDays: 0 } }],
    ['medicine.stockWarningDays', { medicine: { stockWarningDays: 2.5 } }],
    ['medicine.stockWarningDays', { medicine: { stockWarningDays: 31 } }],
  ])('rejects bad medicine details: %s', async (field, overrides) => {
    const response = await agentA.post(REMINDERS).send(medicineBody(overrides));
    expectValidationError(response, field);
  });
});

describe('GET /api/reminders', () => {
  test("lists only the signed-in user's reminders, with stock for medicine", async () => {
    await createReminder(agentA, medicineBody());
    await createReminder(agentA, gymBody());
    await createReminder(agentB, gymBody({ title: 'Bala gym' }));

    const response = await agentA.get(REMINDERS);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('OK');
    const { reminders } = response.body.data;
    expect(reminders.map((reminder) => reminder.title)).toEqual(['Paracetamol', 'Gym']);
    expect(reminders[0].stock).toEqual({ current: 10, daysLeft: 5, low: false });
    expect(reminders[1].stock).toBeNull();
  });

  test('filters by one category or a comma-separated list', async () => {
    await createReminder(agentA, gymBody());
    await createReminder(agentA, gymBody({ title: 'Face wash', category: 'skincare' }));
    await createReminder(agentA, gymBody({ title: 'Oil', category: 'haircare' }));

    const one = await agentA.get(`${REMINDERS}?category=gym`);
    expect(one.body.data.reminders.map((r) => r.title)).toEqual(['Gym']);

    const care = await agentA.get(`${REMINDERS}?category=skincare,haircare`);
    expect(care.body.data.reminders.map((r) => r.title)).toEqual(['Face wash', 'Oil']);
  });

  test('an unknown category is a 400', async () => {
    expectValidationError(await agentA.get(`${REMINDERS}?category=gym,sport`), 'category');
    expectValidationError(await agentA.get(`${REMINDERS}?category=`), 'category');
  });
});

describe('GET /api/reminders/:id', () => {
  test('returns the reminder and its last 14 days of occurrences, newest first', async () => {
    const reminder = await createReminder(
      agentA,
      gymBody({ timesOfDay: ['08:30'], startDate: DAYS_AGO(20) }),
    );
    const twoDaysAgo = moment(DAYS_AGO(2), '08:30');
    await mark(agentA, reminder, twoDaysAgo, 'done');

    const response = await agentA.get(`${REMINDERS}/${reminder.id}`);

    expect(response.status).toBe(200);
    expect(response.body.data.reminder.id).toBe(reminder.id);
    const { recentEvents } = response.body.data;
    expect(recentEvents.length).toBeGreaterThanOrEqual(13);
    expect(recentEvents.length).toBeLessThanOrEqual(14);
    const times = recentEvents.map((event) => event.scheduledAt);
    expect(times).toEqual([...times].sort().reverse());
    expect(recentEvents).toContainEqual({
      scheduledAt: twoDaysAgo,
      localTime: '08:30',
      status: 'done',
    });
    expect(recentEvents).toContainEqual({
      scheduledAt: moment(DAYS_AGO(1), '08:30'),
      localTime: '08:30',
      status: 'missed',
    });
  });

  test("another user's reminder, an unknown id and a bad id", async () => {
    const reminder = await createReminder(agentA);

    expectError(await agentB.get(`${REMINDERS}/${reminder.id}`), 404);
    expectError(await agentA.get(`${REMINDERS}/66b2000000000000000000b1`), 404);
    expectValidationError(await agentA.get(`${REMINDERS}/not-an-id`), 'id');
  });
});

describe('PATCH /api/reminders/:id', () => {
  test('changes only the fields that were sent', async () => {
    const reminder = await createReminder(agentA);

    const response = await agentA.patch(`${REMINDERS}/${reminder.id}`).send({ title: 'Lifting' });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Reminder updated');
    expect(response.body.data.reminder).toEqual({ ...reminder, title: 'Lifting' });
  });

  test('a new stock count starts a new count from now', async () => {
    const reminder = await createReminder(agentA, medicineBody());
    await mark(agentA, reminder, moment(DAYS_AGO(1), '08:30'), 'done');

    const response = await agentA
      .patch(`${REMINDERS}/${reminder.id}`)
      .send({ medicine: { stockCount: 30 } });

    expect(response.status).toBe(200);
    expect(response.body.data.reminder.medicine).toMatchObject({
      dose: '500 mg',
      stockCount: 30,
    });
    expect(response.body.data.reminder.stock).toEqual({ current: 30, daysLeft: 15, low: false });
  });

  test('the type cannot change', async () => {
    const reminder = await createReminder(agentA);
    const response = await agentA
      .patch(`${REMINDERS}/${reminder.id}`)
      .send({ type: 'oneTime', oneTimeAt: moment(DAYS_AHEAD(1), '10:00') });
    expectValidationError(response, 'type');
  });

  test('fields of the other type are rejected', async () => {
    const reminder = await createReminder(agentA);
    const response = await agentA
      .patch(`${REMINDERS}/${reminder.id}`)
      .send({ oneTimeAt: moment(DAYS_AHEAD(1), '10:00') });
    expectValidationError(response, 'oneTimeAt');
  });

  test('the end date cannot be before the start date', async () => {
    const reminder = await createReminder(agentA);
    const response = await agentA
      .patch(`${REMINDERS}/${reminder.id}`)
      .send({ endDate: addDays(DAYS_AGO(10), -2) });
    expectValidationError(response, 'endDate');
  });

  test('changing a medicine reminder to another category drops the medicine details', async () => {
    const reminder = await createReminder(agentA, medicineBody());
    const response = await agentA.patch(`${REMINDERS}/${reminder.id}`).send({ category: 'other' });
    expect(response.status).toBe(200);
    expect(response.body.data.reminder).toMatchObject({
      category: 'other',
      medicine: null,
      stock: null,
    });
  });

  test('medicine details are needed to make a reminder a medicine reminder', async () => {
    const reminder = await createReminder(agentA);
    expectValidationError(
      await agentA.patch(`${REMINDERS}/${reminder.id}`).send({ category: 'medicine' }),
      'medicine',
    );
    const ok = await agentA
      .patch(`${REMINDERS}/${reminder.id}`)
      .send({ category: 'medicine', medicine: { dose: '1 tablet' } });
    expect(ok.status).toBe(200);
    expect(ok.body.data.reminder.medicine.dose).toBe('1 tablet');
  });

  test('medicine details are rejected for other categories', async () => {
    const reminder = await createReminder(agentA);
    const response = await agentA
      .patch(`${REMINDERS}/${reminder.id}`)
      .send({ medicine: { dose: '1 tablet' } });
    expectValidationError(response, 'medicine');
  });

  test('rejects bad values', async () => {
    const reminder = await createReminder(agentA);
    expectValidationError(
      await agentA.patch(`${REMINDERS}/${reminder.id}`).send({ timesOfDay: ['9am'] }),
      'timesOfDay',
    );
    expectValidationError(
      await agentA.patch(`${REMINDERS}/${reminder.id}`).send({ title: '' }),
      'title',
    );
  });

  test("another user's reminder is a 404 and stays unchanged", async () => {
    const reminder = await createReminder(agentA);

    expectError(await agentB.patch(`${REMINDERS}/${reminder.id}`).send({ title: 'Hacked' }), 404);

    const stored = await Reminder.findById(reminder.id).lean();
    expect(stored.title).toBe('Gym');
  });
});

describe('DELETE /api/reminders/:id', () => {
  test('deletes the reminder and its events', async () => {
    const reminder = await createReminder(agentA);
    await mark(agentA, reminder, moment(DAYS_AGO(1), '18:00'), 'done');
    expect(await ReminderEvent.countDocuments({ reminder: reminder.id })).toBe(1);

    const response = await agentA.delete(`${REMINDERS}/${reminder.id}`);

    expect(response.status).toBe(200);
    expectStandardShape(response.body);
    expect(response.body).toEqual({ success: true, data: null, message: 'Reminder deleted' });
    expect(await Reminder.countDocuments({ _id: reminder.id })).toBe(0);
    expect(await ReminderEvent.countDocuments({ reminder: reminder.id })).toBe(0);
    expectError(await agentA.get(`${REMINDERS}/${reminder.id}`), 404);
  });

  test("another user's reminder is a 404 and is not deleted", async () => {
    const reminder = await createReminder(agentA);
    await mark(agentA, reminder, moment(DAYS_AGO(1), '18:00'), 'done');

    expectError(await agentB.delete(`${REMINDERS}/${reminder.id}`), 404);

    expect(await Reminder.countDocuments({ _id: reminder.id })).toBe(1);
    expect(await ReminderEvent.countDocuments({ reminder: reminder.id })).toBe(1);
  });
});

describe('PUT /api/reminders/:id/events', () => {
  test('marks an occurrence done, then skipped, then pending (Undo)', async () => {
    const reminder = await createReminder(agentA);
    const scheduledAt = moment(DAYS_AGO(1), '18:00');

    const done = await mark(agentA, reminder, scheduledAt, 'done');
    expect(done.status).toBe(200);
    expect(done.body).toEqual({
      success: true,
      data: { reminderId: reminder.id, scheduledAt, status: 'done', stock: null },
      message: 'Marked as done',
    });

    const skipped = await mark(agentA, reminder, scheduledAt, 'skipped');
    expect(skipped.body.message).toBe('Marked as skipped');
    const [event] = await ReminderEvent.find({ reminder: reminder.id }).lean();
    expect(event.status).toBe('skipped');
    expect(String(event.user)).toBeTruthy();

    const undone = await mark(agentA, reminder, scheduledAt, 'pending');
    expect(undone.status).toBe(200);
    expect(undone.body.data.status).toBe('pending');
    expect(await ReminderEvent.countDocuments({ reminder: reminder.id })).toBe(0);
  });

  test('sending the same request twice gives the same result, never a 409', async () => {
    const reminder = await createReminder(agentA, medicineBody());
    const scheduledAt = moment(DAYS_AGO(1), '08:30');

    const first = await mark(agentA, reminder, scheduledAt, 'done');
    const second = await mark(agentA, reminder, scheduledAt, 'done');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body.data).toEqual(first.body.data);
    expect(await ReminderEvent.countDocuments({ reminder: reminder.id })).toBe(1);
  });

  test('simultaneous identical requests give one mark and one dose of stock used', async () => {
    const reminder = await createReminder(agentA, medicineBody());
    const scheduledAt = moment(DAYS_AGO(1), '08:30');

    const responses = await Promise.all(
      Array.from({ length: 6 }, () => mark(agentA, reminder, scheduledAt, 'done')),
    );

    responses.forEach((response) => expect(response.status).toBe(200));
    expect(await ReminderEvent.countDocuments({ reminder: reminder.id })).toBe(1);
    const after = await agentA.get(`${REMINDERS}/${reminder.id}`);
    expect(after.body.data.reminder.stock.current).toBe(9);
  });

  test('done on a medicine reminder lowers the stock; skipped does not; Undo restores it', async () => {
    const reminder = await createReminder(agentA, medicineBody());
    const morning = moment(DAYS_AGO(1), '08:30');
    const evening = moment(DAYS_AGO(1), '20:30');

    const done = await mark(agentA, reminder, morning, 'done');
    expect(done.body.data.stock).toEqual({ current: 9, daysLeft: 4, low: false });
    const [event] = await ReminderEvent.find({ reminder: reminder.id }).lean();
    expect(event.tabletsTaken).toBe(1);

    const skipped = await mark(agentA, reminder, evening, 'skipped');
    expect(skipped.body.data.stock.current).toBe(9);

    const undone = await mark(agentA, reminder, morning, 'pending');
    expect(undone.body.data.stock).toEqual({ current: 10, daysLeft: 5, low: false });
  });

  test('stock becomes low when the days left reach the warning limit', async () => {
    const reminder = await createReminder(
      agentA,
      medicineBody({ medicine: { stockCount: 7, stockWarningDays: 3 } }),
    );
    // 7 tablets at 2 a day = 3 days: already low.
    const response = await mark(agentA, reminder, moment(DAYS_AGO(1), '08:30'), 'done');
    expect(response.body.data.stock).toEqual({ current: 6, daysLeft: 3, low: true });
  });

  test('422 when the time is not an occurrence of this reminder', async () => {
    const reminder = await createReminder(agentA);

    expectError(await mark(agentA, reminder, moment(DAYS_AGO(1), '18:01'), 'done'), 422);
    // Before the reminder's start date.
    expectError(await mark(agentA, reminder, moment(DAYS_AGO(30), '18:00'), 'done'), 422);
    expectError(await mark(agentA, reminder, moment(DAYS_AGO(1), '18:01'), 'pending'), 422);
    expect(await ReminderEvent.countDocuments({})).toBe(0);
  });

  test('rejects a bad scheduledAt or status', async () => {
    const reminder = await createReminder(agentA);
    expectValidationError(await mark(agentA, reminder, 'yesterday', 'done'), 'scheduledAt');
    expectValidationError(
      await mark(agentA, reminder, moment(DAYS_AGO(1), '18:00'), 'finished'),
      'status',
    );
  });

  test("another user's reminder is a 404 and gets no event", async () => {
    const reminder = await createReminder(agentA);

    expectError(await mark(agentB, reminder, moment(DAYS_AGO(1), '18:00'), 'done'), 404);

    expect(await ReminderEvent.countDocuments({})).toBe(0);
  });

  test('a mark made before a schedule change can still be undone', async () => {
    const reminder = await createReminder(agentA, gymBody({ timesOfDay: ['18:00'] }));
    const scheduledAt = moment(DAYS_AGO(1), '18:00');
    await mark(agentA, reminder, scheduledAt, 'done');
    await agentA.patch(`${REMINDERS}/${reminder.id}`).send({ timesOfDay: ['19:00'] });

    const undone = await mark(agentA, reminder, scheduledAt, 'pending');

    expect(undone.status).toBe(200);
    expect(await ReminderEvent.countDocuments({ reminder: reminder.id })).toBe(0);
  });
});

describe('GET /api/reminders/occurrences', () => {
  test("lists a day's occurrences in time order with their state and stock", async () => {
    const reminder = await createReminder(agentA, medicineBody());
    const gym = await createReminder(agentA, gymBody());
    await mark(agentA, reminder, moment(DAYS_AGO(1), '08:30'), 'done');
    await createReminder(agentB, gymBody({ title: 'Not mine' }));

    const response = await agentA.get(`${REMINDERS}/occurrences?date=${DAYS_AGO(1)}`);

    expect(response.status).toBe(200);
    expect(response.body.data.date).toBe(DAYS_AGO(1));
    expect(response.body.data.occurrences).toEqual([
      {
        reminderId: reminder.id,
        title: 'Paracetamol',
        category: 'medicine',
        scheduledAt: moment(DAYS_AGO(1), '08:30'),
        localTime: '08:30',
        status: 'done',
        stock: { current: 9, daysLeft: 4, low: false },
      },
      {
        reminderId: gym.id,
        title: 'Gym',
        category: 'gym',
        scheduledAt: moment(DAYS_AGO(1), '18:00'),
        localTime: '18:00',
        status: 'missed',
        stock: null,
      },
      {
        reminderId: reminder.id,
        title: 'Paracetamol',
        category: 'medicine',
        scheduledAt: moment(DAYS_AGO(1), '20:30'),
        localTime: '20:30',
        status: 'missed',
        stock: { current: 9, daysLeft: 4, low: false },
      },
    ]);
  });

  test('a future day is pending, and today is the default', async () => {
    await createReminder(agentA, gymBody());

    const tomorrow = await agentA.get(`${REMINDERS}/occurrences?date=${DAYS_AHEAD(1)}`);
    expect(tomorrow.body.data.occurrences.map((o) => o.status)).toEqual(['pending']);

    const today = await agentA.get(`${REMINDERS}/occurrences`);
    expect(today.body.data.date).toBe(TODAY());
    expect(today.body.data.occurrences).toHaveLength(1);
  });

  test('nothing is generated before the reminder was created', async () => {
    // Created just now: yesterday has no occurrences, and today none that are already past.
    await agentA.post(REMINDERS).send(gymBody());

    const yesterday = await agentA.get(`${REMINDERS}/occurrences?date=${DAYS_AGO(1)}`);
    expect(yesterday.body.data.occurrences).toEqual([]);
  });

  test('an end date stops the occurrences', async () => {
    await createReminder(agentA, gymBody({ endDate: DAYS_AGO(5) }));

    const after = await agentA.get(`${REMINDERS}/occurrences?date=${DAYS_AGO(4)}`);
    expect(after.body.data.occurrences).toEqual([]);
    const on = await agentA.get(`${REMINDERS}/occurrences?date=${DAYS_AGO(5)}`);
    expect(on.body.data.occurrences).toHaveLength(1);
  });

  test('a bad date is a 400', async () => {
    expectValidationError(await agentA.get(`${REMINDERS}/occurrences?date=2026-02-30`), 'date');
  });
});

describe('GET /api/reminders/:id/ics', () => {
  test('returns a calendar file with the recurrence rule and an alert', async () => {
    const reminder = await createReminder(
      agentA,
      medicineBody({ daysOfWeek: [1, 5], endDate: DAYS_AHEAD(30) }),
    );

    const response = await agentA.get(`${REMINDERS}/${reminder.id}/ics`);

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/^text\/calendar/);
    expect(response.headers['content-disposition']).toBe('attachment; filename="paracetamol.ics"');
    expect(response.text).toContain('BEGIN:VCALENDAR');
    expect(response.text.split('BEGIN:VEVENT').length - 1).toBe(2);
    expect(response.text).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,FR;UNTIL=');
    expect(response.text).toContain('BEGIN:VALARM');
  });

  test("another user's reminder is a 404 in the usual JSON format", async () => {
    const reminder = await createReminder(agentA);

    const response = await agentB.get(`${REMINDERS}/${reminder.id}/ics`);

    expectError(response, 404);
    expect(response.headers['content-type']).toMatch(/json/);
  });
});
