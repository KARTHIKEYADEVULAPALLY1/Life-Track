const request = require('supertest');

const app = require('../../src/app');
const AttendanceRecord = require('../../src/models/AttendanceRecord');
const Reminder = require('../../src/models/Reminder');
const { addDays, todayInTimeZone, weekdayOf } = require('../../src/utils/dates');
const { connectTestDb, clearTestDb, disconnectTestDb } = require('../helpers/testDb');
const { registerUser, expectError, expectStandardShape } = require('../helpers/testUsers');

// The Today dashboard (docs/API.md section 11).
// This file sends no login requests: both users sign in by registering.

// Password hashing is slow on purpose, so allow more than Jest's default 5 seconds.
jest.setTimeout(30000);

beforeAll(connectTestDb, 180000);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

const DASHBOARD = '/api/dashboard/today';
const TODAY = () => todayInTimeZone('Asia/Kolkata'); // the zone of every test user

let agentA;
let agentB;
let userA;

beforeEach(async () => {
  agentA = request.agent(app);
  agentB = request.agent(app);
  userA = await registerUser(agentA, { name: 'Asha', email: 'asha@example.com' });
  await registerUser(agentB, { name: 'Bala', email: 'bala@example.com' });
});

async function created(response) {
  if (response.status !== 201) {
    throw new Error(`Test setup failed: ${response.status}`);
  }
  return response.body.data;
}

async function addHabit(agent) {
  return (
    await created(
      await agent.post('/api/habits').send({ name: 'Water', unit: 'glasses', dailyTarget: 8 }),
    )
  ).habit;
}

// A medicine with 1 tablet left and 2 a day, so its stock is low whatever time it is.
// Its creation is moved back in time: nothing is generated for the hours before a
// reminder was created, and this makes both of today's doses exist.
async function addLowStockMedicine(agent) {
  const response = await agent.post('/api/reminders').send({
    title: 'Paracetamol',
    category: 'medicine',
    type: 'recurring',
    timesOfDay: ['08:30', '20:30'],
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    startDate: addDays(TODAY(), -10),
    medicine: { tabletsPerIntake: 1, stockCount: 1, stockWarningDays: 3 },
  });
  const { reminder } = await created(response);
  const longAgo = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
  await Reminder.updateOne(
    { _id: reminder.id },
    { createdAt: longAgo, updatedAt: longAgo },
    // createdAt cannot normally be changed, so this asks for it explicitly.
    { timestamps: false, overwriteImmutable: true },
  );
  return reminder;
}

async function addOneTimeReminder(agent, daysAhead) {
  const oneTimeAt = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
  return (
    await created(
      await agent
        .post('/api/reminders')
        .send({ title: 'Dentist', category: 'booking', type: 'oneTime', oneTimeAt }),
    )
  ).reminder;
}

async function addStudentData(agent, user) {
  await agent.patch('/api/users/me').send({ profiles: ['student'] });
  const subject = (await created(await agent.post('/api/subjects').send({ name: 'Physics' })))
    .subject;
  const slot = (
    await created(
      await agent.post('/api/timetable').send({
        subjectId: subject.id,
        dayOfWeek: weekdayOf(TODAY()),
        startTime: '09:00',
        endTime: '10:00',
      }),
    )
  ).slot;
  const exam = (
    await created(
      await agent.post('/api/exams').send({ subjectId: subject.id, date: addDays(TODAY(), 5) }),
    )
  ).exam;

  // 1 class attended, 3 absent: 25%, far below the 75% threshold plus 3.
  const statuses = ['attended', 'absent', 'absent', 'absent'];
  await AttendanceRecord.insertMany(
    statuses.map((status, index) => ({
      user: user.id,
      subject: subject.id,
      slot: slot.id,
      date: addDays(TODAY(), -(index + 1)),
      status,
    })),
  );
  return { subject, slot, exam };
}

test('GET /api/dashboard/today without a session returns 401', async () => {
  expectError(await request(app).get(DASHBOARD), 401);
});

test('a new user gets today and every section empty', async () => {
  const response = await agentA.get(DASHBOARD);

  expect(response.status).toBe(200);
  expectStandardShape(response.body);
  expect(response.body.data).toEqual({
    date: TODAY(),
    habits: [],
    holiday: null,
    classes: [],
    reminders: [],
    countdowns: [],
    nudges: [],
  });
});

test('habits, reminders, countdowns and nudges come back in the API.md shapes', async () => {
  const habit = await addHabit(agentA);
  const medicine = await addLowStockMedicine(agentA);
  const oneTime = await addOneTimeReminder(agentA, 2);

  const { data } = (await agentA.get(DASHBOARD)).body;

  expect(data.habits).toEqual([
    {
      id: habit.id,
      name: 'Water',
      unit: 'glasses',
      dailyTarget: 8,
      active: true,
      count: 0,
      targetMet: false,
      streak: 0,
    },
  ]);
  // The medicine is due twice today, in time order; the one-time reminder is not due today.
  expect(data.reminders.map((item) => item.localTime)).toEqual(['08:30', '20:30']);
  expect(data.reminders.every((item) => item.reminderId === medicine.id)).toBe(true);
  expect(data.reminders[0]).toEqual({
    reminderId: medicine.id,
    title: 'Paracetamol',
    category: 'medicine',
    scheduledAt: expect.any(String),
    localTime: '08:30',
    status: expect.stringMatching(/^(pending|missed)$/),
    stock: { current: 1, daysLeft: 0, low: true },
  });
  expect(data.countdowns).toEqual([
    { kind: 'reminder', id: oneTime.id, title: 'Dentist', date: addDays(TODAY(), 2), daysLeft: 2 },
  ]);
  expect(data.nudges).toContainEqual({
    type: 'stockLow',
    message: 'Paracetamol: 0 days of tablets left',
    targetId: medicine.id,
  });
});

test('a user with the Student profile also gets classes, exam countdowns and attendance nudges', async () => {
  const { subject, slot, exam } = await addStudentData(agentA, userA);
  const medicine = await addLowStockMedicine(agentA);
  const oneTime = await addOneTimeReminder(agentA, 7);

  const { data } = (await agentA.get(DASHBOARD)).body;

  expect(data.holiday).toBeNull();
  expect(data.classes).toEqual([
    {
      slotId: slot.id,
      subjectId: subject.id,
      subjectName: 'Physics',
      startTime: '09:00',
      endTime: '10:00',
      status: null,
    },
  ]);
  // Nearest first: the exam in 5 days, then the reminder in 7.
  expect(data.countdowns).toEqual([
    { kind: 'exam', id: exam.id, title: 'Physics exam', date: addDays(TODAY(), 5), daysLeft: 5 },
    { kind: 'reminder', id: oneTime.id, title: 'Dentist', date: addDays(TODAY(), 7), daysLeft: 7 },
  ]);
  // Priority order: low stock before low attendance.
  const types = data.nudges.map((item) => item.type);
  expect(types.indexOf('stockLow')).toBeLessThan(types.indexOf('attendanceLow'));
  expect(data.nudges).toContainEqual({
    type: 'attendanceLow',
    message: 'Physics is at 25%',
    targetId: subject.id,
  });
  expect(data.nudges).toContainEqual(
    expect.objectContaining({ type: 'stockLow', targetId: medicine.id }),
  );
});

test('a class marked today shows its status', async () => {
  const { slot } = await addStudentData(agentA, userA);
  await agentA
    .put('/api/attendance/mark')
    .send({ slotId: slot.id, date: TODAY(), status: 'attended' });

  const { data } = (await agentA.get(DASHBOARD)).body;

  expect(data.classes[0].status).toBe('attended');
});

test('without the Student profile, classes and exam countdowns stay empty', async () => {
  // The data exists, then the profile is switched off: turning a profile off deletes nothing.
  await addStudentData(agentA, userA);
  await agentA.patch('/api/users/me').send({ profiles: [] });

  const { data } = (await agentA.get(DASHBOARD)).body;

  expect(data.holiday).toBeNull();
  expect(data.classes).toEqual([]);
  expect(data.countdowns).toEqual([]);
  expect(data.nudges.filter((item) => item.type === 'attendanceLow')).toEqual([]);
});

test("another user's data never appears: it is not shown and gives no nudges", async () => {
  await addHabit(agentA);
  await addLowStockMedicine(agentA);
  await addOneTimeReminder(agentA, 2);
  await addStudentData(agentA, userA);

  await agentB.patch('/api/users/me').send({ profiles: ['student'] });
  const { data } = (await agentB.get(DASHBOARD)).body;

  expect(data).toEqual({
    date: TODAY(),
    habits: [],
    holiday: null,
    classes: [],
    reminders: [],
    countdowns: [],
    nudges: [],
  });
});
