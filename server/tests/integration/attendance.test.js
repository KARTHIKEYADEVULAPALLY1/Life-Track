const request = require('supertest');

const app = require('../../src/app');
const AttendanceRecord = require('../../src/models/AttendanceRecord');
const Exam = require('../../src/models/Exam');
const { addDays, todayInTimeZone, weekdayOf } = require('../../src/utils/dates');
const { connectTestDb, clearTestDb, disconnectTestDb } = require('../helpers/testDb');
const {
  registerUser,
  expectError,
  expectStandardShape,
  expectValidationError,
} = require('../helpers/testUsers');

// Attendance and exams (docs/API.md sections 9 and 10).
// This file sends no login requests: both users sign in by registering.

// Password hashing is slow on purpose, so allow more than Jest's default 5 seconds.
jest.setTimeout(30000);

beforeAll(connectTestDb, 180000);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

const ATTENDANCE = '/api/attendance';
const EXAMS = '/api/exams';

// The test users live in Asia/Kolkata (see testUsers.js), so "today" is worked out there.
const TODAY = () => todayInTimeZone('Asia/Kolkata');
const DAYS_AGO = (n) => addDays(TODAY(), -n);
const DAYS_AHEAD = (n) => addDays(TODAY(), n);

// The most recent date on or before yesterday that falls on this day of the week.
function pastDateOn(dayOfWeek) {
  let date = DAYS_AGO(1);
  while (weekdayOf(date) !== dayOfWeek) date = addDays(date, -1);
  return date;
}

let agentA;
let agentB;
let userA;
let userB;

beforeEach(async () => {
  agentA = request.agent(app);
  agentB = request.agent(app);
  userA = await registerUser(agentA, { name: 'Asha', email: 'asha@example.com' });
  userB = await registerUser(agentB, { name: 'Bala', email: 'bala@example.com' });
  await agentA.patch('/api/users/me').send({ profiles: ['student'] });
  await agentB.patch('/api/users/me').send({ profiles: ['student'] });
});

async function createSubject(agent, name = 'Maths') {
  const response = await agent.post('/api/subjects').send({ name });
  return response.body.data.subject;
}

async function createSlot(agent, subject, overrides = {}) {
  const response = await agent.post('/api/timetable').send({
    subjectId: subject.id,
    dayOfWeek: 4,
    startTime: '09:00',
    endTime: '10:00',
    ...overrides,
  });
  return response.body.data.slot;
}

function mark(agent, slot, date, status) {
  return agent.put(`${ATTENDANCE}/mark`).send({ slotId: slot.id, date, status });
}

// Writes records straight into the database, on consecutive days going back from yesterday.
async function seedRecords(user, subject, slot, statuses) {
  const records = statuses.map((status, index) => ({
    user: user.id,
    subject: subject.id,
    slot: slot.id,
    date: DAYS_AGO(index + 1),
    status,
  }));
  await AttendanceRecord.insertMany(records);
}

const repeat = (status, times) => Array.from({ length: times }, () => status);

describe('every endpoint needs a signed-in user with the Student profile', () => {
  const someId = '66c3000000000000000000c1';
  const endpoints = [
    ['GET', `${ATTENDANCE}/today`],
    ['PUT', `${ATTENDANCE}/mark`],
    ['GET', `${ATTENDANCE}/stats`],
    ['GET', `${ATTENDANCE}/simulate?subjectId=${someId}&skip=1`],
    ['GET', EXAMS],
    ['POST', EXAMS],
    ['PATCH', `${EXAMS}/${someId}`],
    ['DELETE', `${EXAMS}/${someId}`],
  ];

  test.each(endpoints)('%s %s returns 401 without a session', async (method, path) => {
    expectError(await request(app)[method.toLowerCase()](path).send({}), 401);
  });

  test.each(endpoints)(
    '%s %s returns 404 when the Student profile is off',
    async (method, path) => {
      const agent = request.agent(app);
      await registerUser(agent, { name: 'Chitra', email: 'chitra@example.com' });
      expectError(await agent[method.toLowerCase()](path).send({}), 404);
    },
  );
});

describe('GET /api/attendance/today', () => {
  test("lists the day's classes in time order with their status", async () => {
    const maths = await createSubject(agentA, 'Maths');
    const physics = await createSubject(agentA, 'Physics');
    const date = pastDateOn(4);
    const late = await createSlot(agentA, physics, { startTime: '14:00', endTime: '15:00' });
    const early = await createSlot(agentA, maths);
    await createSlot(agentA, maths, { dayOfWeek: 2 }); // another weekday: not listed
    await mark(agentA, early, date, 'attended');

    const response = await agentA.get(`${ATTENDANCE}/today?date=${date}`);

    expect(response.status).toBe(200);
    expectStandardShape(response.body);
    expect(response.body.data).toEqual({
      date,
      holiday: null,
      classes: [
        {
          slotId: early.id,
          subjectId: maths.id,
          subjectName: 'Maths',
          startTime: '09:00',
          endTime: '10:00',
          status: 'attended',
        },
        {
          slotId: late.id,
          subjectId: physics.id,
          subjectName: 'Physics',
          startTime: '14:00',
          endTime: '15:00',
          status: null,
        },
      ],
    });
  });

  test("defaults to today in the user time zone and lists only the user's own classes", async () => {
    await createSlot(agentA, await createSubject(agentA), { dayOfWeek: weekdayOf(TODAY()) });
    await createSlot(agentB, await createSubject(agentB), { dayOfWeek: weekdayOf(TODAY()) });

    const response = await agentA.get(`${ATTENDANCE}/today`);

    expect(response.body.data.date).toBe(TODAY());
    expect(response.body.data.classes).toHaveLength(1);
  });

  test('on a holiday it returns the label and no classes', async () => {
    const date = pastDateOn(4);
    await createSlot(agentA, await createSubject(agentA));
    await agentA
      .post('/api/holidays')
      .send({ startDate: addDays(date, -1), endDate: date, label: 'Winter break' });

    const response = await agentA.get(`${ATTENDANCE}/today?date=${date}`);

    expect(response.body.data).toEqual({ date, holiday: { label: 'Winter break' }, classes: [] });
  });

  test('a holiday with no label has an empty label', async () => {
    const date = pastDateOn(4);
    await agentA.post('/api/holidays').send({ startDate: date });
    const response = await agentA.get(`${ATTENDANCE}/today?date=${date}`);
    expect(response.body.data.holiday).toEqual({ label: '' });
  });

  test('a bad date is a 400', async () => {
    expectValidationError(await agentA.get(`${ATTENDANCE}/today?date=2026-02-30`), 'date');
  });
});

describe('PUT /api/attendance/mark', () => {
  test('sets, changes and clears the status of a class', async () => {
    const maths = await createSubject(agentA);
    const slot = await createSlot(agentA, maths);
    const date = pastDateOn(4);

    const attended = await mark(agentA, slot, date, 'attended');
    expect(attended.status).toBe(200);
    expectStandardShape(attended.body);
    expect(attended.body).toEqual({
      success: true,
      data: { slotId: slot.id, subjectId: maths.id, date, status: 'attended' },
      message: 'Marked attended',
    });

    const absent = await mark(agentA, slot, date, 'absent');
    expect(absent.body.message).toBe('Marked absent');
    const cancelled = await mark(agentA, slot, date, 'cancelled');
    expect(cancelled.body.message).toBe('Marked cancelled');
    const [record] = await AttendanceRecord.find({ slot: slot.id }).lean();
    expect(record.status).toBe('cancelled');
    expect(String(record.subject)).toBe(maths.id);
    expect(String(record.user)).toBe(userA.id);

    const cleared = await mark(agentA, slot, date, null);
    expect(cleared.status).toBe(200);
    expect(cleared.body.data.status).toBeNull();
    expect(await AttendanceRecord.countDocuments({ slot: slot.id })).toBe(0);
  });

  test('sending the same request twice gives the same result, never a 409', async () => {
    const slot = await createSlot(agentA, await createSubject(agentA));
    const date = pastDateOn(4);

    const first = await mark(agentA, slot, date, 'attended');
    const second = await mark(agentA, slot, date, 'attended');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    expect(await AttendanceRecord.countDocuments({ slot: slot.id })).toBe(1);
  });

  test('simultaneous identical requests give one record', async () => {
    const slot = await createSlot(agentA, await createSubject(agentA));
    const date = pastDateOn(4);

    const responses = await Promise.all(
      Array.from({ length: 6 }, () => mark(agentA, slot, date, 'attended')),
    );

    responses.forEach((response) => expect(response.status).toBe(200));
    expect(await AttendanceRecord.countDocuments({ slot: slot.id })).toBe(1);
  });

  test('clearing a class that is not marked is fine', async () => {
    const slot = await createSlot(agentA, await createSubject(agentA));
    expect((await mark(agentA, slot, pastDateOn(4), null)).status).toBe(200);
  });

  test('a date that is a holiday is a 422 and saves nothing', async () => {
    const slot = await createSlot(agentA, await createSubject(agentA));
    const date = pastDateOn(4);
    await agentA
      .post('/api/holidays')
      .send({ startDate: addDays(date, -2), endDate: addDays(date, 2) });

    expectError(await mark(agentA, slot, date, 'attended'), 422);
    expect(await AttendanceRecord.countDocuments({})).toBe(0);
  });

  test('a date on the wrong weekday is a 422 and saves nothing', async () => {
    const slot = await createSlot(agentA, await createSubject(agentA)); // Thursdays
    expectError(await mark(agentA, slot, pastDateOn(3), 'attended'), 422);
    expect(await AttendanceRecord.countDocuments({})).toBe(0);
  });

  test('a date in the future is a 400 on the date field', async () => {
    const slot = await createSlot(agentA, await createSubject(agentA));
    expectValidationError(await mark(agentA, slot, DAYS_AHEAD(1), 'attended'), 'date');
  });

  test('rejects a bad slot id, date or status', async () => {
    const slot = await createSlot(agentA, await createSubject(agentA));
    const date = pastDateOn(4);
    expectValidationError(await mark(agentA, { id: 'nope' }, date, 'attended'), 'slotId');
    expectValidationError(await mark(agentA, slot, '2026-02-30', 'attended'), 'date');
    expectValidationError(await mark(agentA, slot, date, 'late'), 'status');
    expectValidationError(await mark(agentA, slot, date, undefined), 'status');
  });

  test("another user's class is a 404 and saves nothing", async () => {
    const slot = await createSlot(agentA, await createSubject(agentA));

    expectError(await mark(agentB, slot, pastDateOn(4), 'attended'), 404);
    expectError(
      await mark(agentB, { id: '66d4000000000000000000d1' }, pastDateOn(4), 'attended'),
      404,
    );
    expect(await AttendanceRecord.countDocuments({})).toBe(0);
  });

  test('a mark shows up in Today', async () => {
    const slot = await createSlot(agentA, await createSubject(agentA));
    const date = pastDateOn(4);
    await mark(agentA, slot, date, 'absent');

    const day = await agentA.get(`${ATTENDANCE}/today?date=${date}`);
    expect(day.body.data.classes[0].status).toBe('absent');
  });
});

describe('GET /api/attendance/stats', () => {
  async function seedExample() {
    const maths = await createSubject(agentA, 'Maths');
    const physics = await createSubject(agentA, 'Physics');
    const mathsSlot = await createSlot(agentA, maths);
    const physicsSlot = await createSlot(agentA, physics, { dayOfWeek: 2 });
    // Maths: 16 attended, 4 absent, 1 cancelled. Physics: 14 attended, 6 absent.
    await seedRecords(userA, maths, mathsSlot, [
      ...repeat('attended', 16),
      ...repeat('absent', 4),
      'cancelled',
    ]);
    await seedRecords(userA, physics, physicsSlot, [
      ...repeat('attended', 14),
      ...repeat('absent', 6),
    ]);
    return { maths, physics };
  }

  test('returns the overall and per-subject figures from API.md', async () => {
    const { maths, physics } = await seedExample();

    const response = await agentA.get(`${ATTENDANCE}/stats`);

    expect(response.status).toBe(200);
    expectStandardShape(response.body);
    expect(response.body.data).toEqual({
      threshold: 75,
      overall: {
        held: 40,
        attended: 30,
        absent: 10,
        cancelled: 1,
        percentage: 75,
        canSkip: 0,
        mustAttend: 0,
        belowBuffer: true,
      },
      subjects: [
        {
          subjectId: maths.id,
          subjectName: 'Maths',
          held: 20,
          attended: 16,
          absent: 4,
          cancelled: 1,
          percentage: 80,
          canSkip: 1,
          mustAttend: 0,
          belowBuffer: false,
        },
        {
          subjectId: physics.id,
          subjectName: 'Physics',
          held: 20,
          attended: 14,
          absent: 6,
          cancelled: 0,
          percentage: 70,
          canSkip: 0,
          mustAttend: 4,
          belowBuffer: true,
        },
      ],
    });
  });

  test('records on a date that is later made a holiday are kept but not counted', async () => {
    const { maths } = await seedExample();
    // Maths records are on yesterday ... 21 days ago, oldest first in the seed order
    // attended x16: DAYS_AGO(1) to DAYS_AGO(16). Cover DAYS_AGO(1) and DAYS_AGO(2).
    await agentA.post('/api/holidays').send({ startDate: DAYS_AGO(2), endDate: DAYS_AGO(1) });

    const response = await agentA.get(`${ATTENDANCE}/stats`);

    const mathsStats = response.body.data.subjects.find(
      (subject) => subject.subjectId === maths.id,
    );
    expect(mathsStats).toMatchObject({ held: 18, attended: 14, absent: 4 });
    expect(await AttendanceRecord.countDocuments({ subject: maths.id })).toBe(21);
  });

  test('a subject with no classes held shows nulls', async () => {
    const maths = await createSubject(agentA, 'Maths');

    const response = await agentA.get(`${ATTENDANCE}/stats`);

    expect(response.body.data.overall).toEqual({
      held: 0,
      attended: 0,
      absent: 0,
      cancelled: 0,
      percentage: null,
      canSkip: null,
      mustAttend: null,
      belowBuffer: false,
    });
    expect(response.body.data.subjects).toEqual([
      expect.objectContaining({
        subjectId: maths.id,
        held: 0,
        percentage: null,
        canSkip: null,
        mustAttend: null,
      }),
    ]);
  });

  test("uses the user's attendance threshold and ignores other users' records", async () => {
    const { maths } = await seedExample();
    const theirs = await createSubject(agentB, 'Maths');
    const theirSlot = await createSlot(agentB, theirs);
    await seedRecords(userB, theirs, theirSlot, repeat('absent', 9));
    await agentA.patch('/api/users/me').send({ attendanceThreshold: 80 });

    const response = await agentA.get(`${ATTENDANCE}/stats`);

    expect(response.body.data.threshold).toBe(80);
    expect(response.body.data.overall).toMatchObject({ held: 40, percentage: 75, mustAttend: 10 });
    // Maths 16 of 20 at 80%: 16/20 is exactly 80%, so no room to skip.
    const mathsStats = response.body.data.subjects.find(
      (subject) => subject.subjectId === maths.id,
    );
    expect(mathsStats).toMatchObject({ canSkip: 0, mustAttend: 0 });
  });
});

describe('GET /api/attendance/simulate', () => {
  test('returns the percentage after skipping the next classes and changes nothing', async () => {
    const maths = await createSubject(agentA, 'Maths');
    const slot = await createSlot(agentA, maths);
    await seedRecords(userA, maths, slot, [...repeat('attended', 16), ...repeat('absent', 4)]);

    const response = await agentA.get(`${ATTENDANCE}/simulate?subjectId=${maths.id}&skip=2`);

    expect(response.status).toBe(200);
    expectStandardShape(response.body);
    expect(response.body.data).toEqual({
      subjectId: maths.id,
      skip: 2,
      currentPercentage: 80,
      resultPercentage: 72.7,
      threshold: 75,
      staysAtOrAboveThreshold: false,
    });
    expect(await AttendanceRecord.countDocuments({})).toBe(20);

    const one = await agentA.get(`${ATTENDANCE}/simulate?subjectId=${maths.id}&skip=1`);
    expect(one.body.data).toMatchObject({ resultPercentage: 76.2, staysAtOrAboveThreshold: true });
  });

  test('with no classes held the current percentage is null', async () => {
    const maths = await createSubject(agentA, 'Maths');

    const none = await agentA.get(`${ATTENDANCE}/simulate?subjectId=${maths.id}&skip=0`);
    expect(none.body.data).toMatchObject({
      currentPercentage: null,
      resultPercentage: null,
      staysAtOrAboveThreshold: null,
    });

    const some = await agentA.get(`${ATTENDANCE}/simulate?subjectId=${maths.id}&skip=3`);
    expect(some.body.data).toMatchObject({
      currentPercentage: null,
      resultPercentage: 0,
      staysAtOrAboveThreshold: false,
    });
  });

  test("rejects a bad subject id or skip, and another user's subject is a 404", async () => {
    const maths = await createSubject(agentA, 'Maths');

    expectValidationError(
      await agentA.get(`${ATTENDANCE}/simulate?subjectId=nope&skip=1`),
      'subjectId',
    );
    expectValidationError(
      await agentA.get(`${ATTENDANCE}/simulate?subjectId=${maths.id}&skip=201`),
      'skip',
    );
    expectValidationError(
      await agentA.get(`${ATTENDANCE}/simulate?subjectId=${maths.id}&skip=-1`),
      'skip',
    );
    expectValidationError(
      await agentA.get(`${ATTENDANCE}/simulate?subjectId=${maths.id}&skip=1.5`),
      'skip',
    );
    expectValidationError(await agentA.get(`${ATTENDANCE}/simulate?subjectId=${maths.id}`), 'skip');
    expectError(await agentB.get(`${ATTENDANCE}/simulate?subjectId=${maths.id}&skip=1`), 404);
  });
});

describe('exams', () => {
  test('add, list with the countdown, change and remove', async () => {
    const physics = await createSubject(agentA, 'Physics');

    const created = await agentA.post(EXAMS).send({ subjectId: physics.id, date: DAYS_AHEAD(5) });
    expect(created.status).toBe(201);
    expectStandardShape(created.body);
    expect(created.body.message).toBe('Exam added');
    expect(created.body.data.exam).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{24}$/),
      subjectId: physics.id,
      subjectName: 'Physics',
      date: DAYS_AHEAD(5),
      daysLeft: 5,
    });
    const { id } = created.body.data.exam;

    const list = await agentA.get(EXAMS);
    expect(list.status).toBe(200);
    expect(list.body.data.exams).toEqual([created.body.data.exam]);

    const changed = await agentA.patch(`${EXAMS}/${id}`).send({ date: DAYS_AHEAD(6) });
    expect(changed.status).toBe(200);
    expect(changed.body.message).toBe('Exam updated');
    expect(changed.body.data.exam).toMatchObject({ date: DAYS_AHEAD(6), daysLeft: 6 });

    const removed = await agentA.delete(`${EXAMS}/${id}`);
    expect(removed.body).toEqual({ success: true, data: null, message: 'Exam removed' });
    expect((await agentA.get(EXAMS)).body.data.exams).toEqual([]);
  });

  test('lists from today onward in date order; ?all=true includes past exams', async () => {
    const physics = await createSubject(agentA, 'Physics');
    await Exam.create([
      { user: userA.id, subject: physics.id, date: DAYS_AHEAD(9) },
      { user: userA.id, subject: physics.id, date: DAYS_AGO(3) },
      { user: userA.id, subject: physics.id, date: TODAY() },
    ]);

    const upcoming = await agentA.get(EXAMS);
    expect(upcoming.body.data.exams.map((exam) => exam.daysLeft)).toEqual([0, 9]);

    const all = await agentA.get(`${EXAMS}?all=true`);
    expect(all.body.data.exams.map((exam) => exam.daysLeft)).toEqual([-3, 0, 9]);
  });

  test("lists only the user's own exams", async () => {
    await agentB
      .post(EXAMS)
      .send({ subjectId: (await createSubject(agentB)).id, date: DAYS_AHEAD(2) });
    expect((await agentA.get(EXAMS)).body.data.exams).toEqual([]);
  });

  test("can move an exam to another of the user's subjects", async () => {
    const physics = await createSubject(agentA, 'Physics');
    const maths = await createSubject(agentA, 'Maths');
    const { body } = await agentA.post(EXAMS).send({ subjectId: physics.id, date: DAYS_AHEAD(2) });

    const changed = await agentA
      .patch(`${EXAMS}/${body.data.exam.id}`)
      .send({ subjectId: maths.id });

    expect(changed.body.data.exam).toMatchObject({ subjectId: maths.id, subjectName: 'Maths' });
  });

  test.each([
    ['subjectId', { subjectId: 'nope' }],
    ['date', { date: '2026-02-30' }],
    ['date', { date: undefined }],
  ])('rejects a bad %s', async (field, overrides) => {
    const physics = await createSubject(agentA, 'Physics');
    const body = { subjectId: physics.id, date: DAYS_AHEAD(2), ...overrides };
    expectValidationError(await agentA.post(EXAMS).send(body), field);
    expectValidationError(await agentA.get(`${EXAMS}?all=maybe`), 'all');
  });

  test("another user's subject is a 404 for add and change, and nothing is saved", async () => {
    const theirs = await createSubject(agentB, 'Physics');
    const mine = await createSubject(agentA, 'Maths');
    const { body } = await agentA.post(EXAMS).send({ subjectId: mine.id, date: DAYS_AHEAD(2) });

    expectError(await agentA.post(EXAMS).send({ subjectId: theirs.id, date: DAYS_AHEAD(2) }), 404);
    expectError(
      await agentA.patch(`${EXAMS}/${body.data.exam.id}`).send({ subjectId: theirs.id }),
      404,
    );
    expect(await Exam.countDocuments({})).toBe(1);
  });

  test("another user's exam is a 404 and is not changed or removed", async () => {
    const maths = await createSubject(agentA, 'Maths');
    const { body } = await agentA.post(EXAMS).send({ subjectId: maths.id, date: DAYS_AHEAD(2) });
    const { id } = body.data.exam;

    expectError(await agentB.patch(`${EXAMS}/${id}`).send({ date: DAYS_AHEAD(3) }), 404);
    expectError(await agentB.delete(`${EXAMS}/${id}`), 404);
    expect((await Exam.findById(id).lean()).date).toBe(DAYS_AHEAD(2));
  });
});
