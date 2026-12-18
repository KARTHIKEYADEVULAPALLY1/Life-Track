const request = require('supertest');

const app = require('../../src/app');
const AttendanceRecord = require('../../src/models/AttendanceRecord');
const Exam = require('../../src/models/Exam');
const Subject = require('../../src/models/Subject');
const TimetableSlot = require('../../src/models/TimetableSlot');
const { connectTestDb, clearTestDb, disconnectTestDb } = require('../helpers/testDb');
const {
  registerUser,
  expectError,
  expectStandardShape,
  expectValidationError,
} = require('../helpers/testUsers');

// Subjects, timetable and holidays (docs/API.md sections 6 to 8).
// This file sends no login requests: both users sign in by registering.

// Password hashing is slow on purpose, so allow more than Jest's default 5 seconds.
jest.setTimeout(30000);

beforeAll(connectTestDb, 180000);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

const SUBJECTS = '/api/subjects';
const TIMETABLE = '/api/timetable';
const HOLIDAYS = '/api/holidays';

let agentA;
let agentB;
let userA;

// Switches the Student profile on, the way the Settings page does.
async function becomeStudent(agent) {
  const response = await agent.patch('/api/users/me').send({ profiles: ['student'] });
  if (response.status !== 200) {
    throw new Error(`Test setup failed: enabling the student profile returned ${response.status}`);
  }
}

beforeEach(async () => {
  agentA = request.agent(app);
  agentB = request.agent(app);
  userA = await registerUser(agentA, { name: 'Asha', email: 'asha@example.com' });
  await registerUser(agentB, { name: 'Bala', email: 'bala@example.com' });
  await becomeStudent(agentA);
  await becomeStudent(agentB);
});

async function createSubject(agent, name = 'Maths') {
  const response = await agent.post(SUBJECTS).send({ name });
  if (response.status !== 201) {
    throw new Error(`Test setup failed: create subject returned ${response.status}`);
  }
  return response.body.data.subject;
}

async function createSlot(agent, subject, overrides = {}) {
  const response = await agent.post(TIMETABLE).send({
    subjectId: subject.id,
    dayOfWeek: 4,
    startTime: '09:00',
    endTime: '10:00',
    ...overrides,
  });
  if (response.status !== 201) {
    throw new Error(`Test setup failed: create slot returned ${response.status}`);
  }
  return response.body.data.slot;
}

describe('every endpoint needs a signed-in user with the Student profile', () => {
  const someId = '66c3000000000000000000c1';
  const endpoints = [
    ['GET', SUBJECTS],
    ['POST', SUBJECTS],
    ['PATCH', `${SUBJECTS}/${someId}`],
    ['DELETE', `${SUBJECTS}/${someId}`],
    ['GET', TIMETABLE],
    ['POST', TIMETABLE],
    ['PATCH', `${TIMETABLE}/${someId}`],
    ['DELETE', `${TIMETABLE}/${someId}`],
    ['GET', HOLIDAYS],
    ['POST', HOLIDAYS],
    ['PATCH', `${HOLIDAYS}/${someId}`],
    ['DELETE', `${HOLIDAYS}/${someId}`],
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

describe('subjects', () => {
  test('add, list, rename and delete', async () => {
    const created = await agentA.post(SUBJECTS).send({ name: '  Maths ' });
    expect(created.status).toBe(201);
    expectStandardShape(created.body);
    expect(created.body.message).toBe('Subject added');
    expect(created.body.data.subject).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{24}$/),
      name: 'Maths',
    });
    const { id } = created.body.data.subject;

    const list = await agentA.get(SUBJECTS);
    expect(list.status).toBe(200);
    expect(list.body.data.subjects).toEqual([{ id, name: 'Maths' }]);

    const renamed = await agentA.patch(`${SUBJECTS}/${id}`).send({ name: 'Mathematics' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.message).toBe('Subject updated');
    expect(renamed.body.data.subject).toEqual({ id, name: 'Mathematics' });

    const removed = await agentA.delete(`${SUBJECTS}/${id}`);
    expect(removed.body).toEqual({ success: true, data: null, message: 'Subject deleted' });
    expect((await agentA.get(SUBJECTS)).body.data.subjects).toEqual([]);
  });

  test("lists only the signed-in user's subjects", async () => {
    await createSubject(agentA, 'Maths');
    await createSubject(agentB, 'Physics');
    const list = await agentA.get(SUBJECTS);
    expect(list.body.data.subjects.map((subject) => subject.name)).toEqual(['Maths']);
  });

  test.each([[''], ['   '], ['x'.repeat(61)]])('rejects the name %j', async (name) => {
    expectValidationError(await agentA.post(SUBJECTS).send({ name }), 'name');
  });

  test('a duplicate name is a 409, ignoring case, for add and rename', async () => {
    await createSubject(agentA, 'Maths');
    const other = await createSubject(agentA, 'Physics');

    expectError(await agentA.post(SUBJECTS).send({ name: 'maths' }), 409);
    expectError(await agentA.patch(`${SUBJECTS}/${other.id}`).send({ name: 'MATHS' }), 409);
    // Keeping its own name (even in different case) is fine.
    expect((await agentA.patch(`${SUBJECTS}/${other.id}`).send({ name: 'PHYSICS' })).status).toBe(
      200,
    );
  });

  test('two users can have a subject with the same name', async () => {
    await createSubject(agentA, 'Maths');
    expect((await agentB.post(SUBJECTS).send({ name: 'Maths' })).status).toBe(201);
  });

  test("another user's subject is a 404 for rename and delete, and is not changed", async () => {
    const subject = await createSubject(agentA, 'Maths');

    expectError(await agentB.patch(`${SUBJECTS}/${subject.id}`).send({ name: 'Hacked' }), 404);
    expectError(await agentB.delete(`${SUBJECTS}/${subject.id}`), 404);
    expect((await Subject.findById(subject.id).lean()).name).toBe('Maths');
    expectValidationError(await agentA.delete(`${SUBJECTS}/not-an-id`), 'id');
  });

  test("deleting a subject deletes its classes, records and exams, and nobody else's", async () => {
    const maths = await createSubject(agentA, 'Maths');
    const physics = await createSubject(agentA, 'Physics');
    const mathsSlot = await createSlot(agentA, maths);
    const physicsSlot = await createSlot(agentA, physics);
    const base = { user: userA.id, date: '2026-12-17', status: 'attended' };
    await AttendanceRecord.create({ ...base, subject: maths.id, slot: mathsSlot.id });
    await AttendanceRecord.create({ ...base, subject: physics.id, slot: physicsSlot.id });
    await Exam.create({ user: userA.id, subject: maths.id, date: '2026-12-22' });
    await Exam.create({ user: userA.id, subject: physics.id, date: '2026-12-23' });

    expect((await agentA.delete(`${SUBJECTS}/${maths.id}`)).status).toBe(200);

    expect(await TimetableSlot.countDocuments({ subject: maths.id })).toBe(0);
    expect(await AttendanceRecord.countDocuments({ subject: maths.id })).toBe(0);
    expect(await Exam.countDocuments({ subject: maths.id })).toBe(0);
    expect(await TimetableSlot.countDocuments({ subject: physics.id })).toBe(1);
    expect(await AttendanceRecord.countDocuments({ subject: physics.id })).toBe(1);
    expect(await Exam.countDocuments({ subject: physics.id })).toBe(1);
  });
});

describe('timetable', () => {
  test('add, list in day and time order, change and remove', async () => {
    const maths = await createSubject(agentA, 'Maths');
    const created = await agentA.post(TIMETABLE).send({
      subjectId: maths.id,
      dayOfWeek: 4,
      startTime: '09:00',
      endTime: '10:00',
    });
    expect(created.status).toBe(201);
    expect(created.body.message).toBe('Class added');
    expect(created.body.data.slot).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{24}$/),
      subjectId: maths.id,
      subjectName: 'Maths',
      dayOfWeek: 4,
      startTime: '09:00',
      endTime: '10:00',
    });

    await createSlot(agentA, maths, { dayOfWeek: 1, startTime: '14:00', endTime: '15:00' });
    await createSlot(agentA, maths, { dayOfWeek: 1, startTime: '08:00', endTime: '09:00' });
    const list = await agentA.get(TIMETABLE);
    expect(list.body.data.slots.map((slot) => [slot.dayOfWeek, slot.startTime])).toEqual([
      [1, '08:00'],
      [1, '14:00'],
      [4, '09:00'],
    ]);

    const { id } = created.body.data.slot;
    const changed = await agentA
      .patch(`${TIMETABLE}/${id}`)
      .send({ startTime: '09:30', endTime: '10:30' });
    expect(changed.status).toBe(200);
    expect(changed.body.message).toBe('Class updated');
    expect(changed.body.data.slot).toMatchObject({
      startTime: '09:30',
      endTime: '10:30',
      dayOfWeek: 4,
    });

    const removed = await agentA.delete(`${TIMETABLE}/${id}`);
    expect(removed.body).toEqual({ success: true, data: null, message: 'Class removed' });
  });

  test.each([
    ['subjectId', { subjectId: 'nope' }],
    ['dayOfWeek', { dayOfWeek: 7 }],
    ['dayOfWeek', { dayOfWeek: 1.5 }],
    ['startTime', { startTime: '9am' }],
    ['endTime', { endTime: '25:00' }],
    ['endTime', { endTime: '09:00' }],
    ['endTime', { endTime: '08:00' }],
  ])('rejects a bad %s', async (field, overrides) => {
    const maths = await createSubject(agentA, 'Maths');
    const body = {
      subjectId: maths.id,
      dayOfWeek: 4,
      startTime: '09:00',
      endTime: '10:00',
      ...overrides,
    };
    expectValidationError(await agentA.post(TIMETABLE).send(body), field);
  });

  test('changing one time is checked against the stored other one', async () => {
    const maths = await createSubject(agentA, 'Maths');
    const slot = await createSlot(agentA, maths);
    expectValidationError(
      await agentA.patch(`${TIMETABLE}/${slot.id}`).send({ endTime: '08:30' }),
      'endTime',
    );
    expectValidationError(
      await agentA.patch(`${TIMETABLE}/${slot.id}`).send({ startTime: '11:00' }),
      'endTime',
    );
  });

  test("another user's subject is a 404 for add and change, and nothing is saved", async () => {
    const theirs = await createSubject(agentB, 'Physics');
    const mine = await createSubject(agentA, 'Maths');
    const slot = await createSlot(agentA, mine);

    const body = { subjectId: theirs.id, dayOfWeek: 4, startTime: '09:00', endTime: '10:00' };
    expectError(await agentA.post(TIMETABLE).send(body), 404);
    expectError(await agentA.patch(`${TIMETABLE}/${slot.id}`).send({ subjectId: theirs.id }), 404);
    expect(await TimetableSlot.countDocuments({})).toBe(1);
  });

  test("another user's class is a 404 and is not changed or removed", async () => {
    const maths = await createSubject(agentA, 'Maths');
    const slot = await createSlot(agentA, maths);

    expectError(await agentB.patch(`${TIMETABLE}/${slot.id}`).send({ startTime: '09:15' }), 404);
    expectError(await agentB.delete(`${TIMETABLE}/${slot.id}`), 404);
    expect((await TimetableSlot.findById(slot.id).lean()).startTime).toBe('09:00');
  });

  test("another user's timetable is not listed", async () => {
    await createSlot(agentB, await createSubject(agentB, 'Physics'));
    expect((await agentA.get(TIMETABLE)).body.data.slots).toEqual([]);
  });

  test('removing a class keeps its attendance records', async () => {
    const maths = await createSubject(agentA, 'Maths');
    const slot = await createSlot(agentA, maths);
    await AttendanceRecord.create({
      user: userA.id,
      subject: maths.id,
      slot: slot.id,
      date: '2026-12-17',
      status: 'attended',
    });

    expect((await agentA.delete(`${TIMETABLE}/${slot.id}`)).status).toBe(200);

    expect(await AttendanceRecord.countDocuments({ slot: slot.id })).toBe(1);
  });
});

describe('holidays', () => {
  test('add a range, list, change and remove', async () => {
    const created = await agentA
      .post(HOLIDAYS)
      .send({ startDate: '2026-12-24', endDate: '2026-12-26', label: 'Winter break' });
    expect(created.status).toBe(201);
    expect(created.body.message).toBe('Holiday added');
    expect(created.body.data.holiday).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{24}$/),
      startDate: '2026-12-24',
      endDate: '2026-12-26',
      label: 'Winter break',
    });
    const { id } = created.body.data.holiday;

    const list = await agentA.get(HOLIDAYS);
    expect(list.body.data.holidays).toHaveLength(1);

    const changed = await agentA.patch(`${HOLIDAYS}/${id}`).send({ label: 'Christmas break' });
    expect(changed.status).toBe(200);
    expect(changed.body.message).toBe('Holiday updated');
    expect(changed.body.data.holiday).toMatchObject({
      label: 'Christmas break',
      endDate: '2026-12-26',
    });

    const removed = await agentA.delete(`${HOLIDAYS}/${id}`);
    expect(removed.body).toEqual({ success: true, data: null, message: 'Holiday removed' });
  });

  test('the end date defaults to the start date and the label to empty', async () => {
    const response = await agentA.post(HOLIDAYS).send({ startDate: '2026-12-25' });
    expect(response.body.data.holiday).toMatchObject({
      startDate: '2026-12-25',
      endDate: '2026-12-25',
      label: '',
    });
  });

  test('holidays are listed by start date', async () => {
    await agentA.post(HOLIDAYS).send({ startDate: '2026-12-30' });
    await agentA.post(HOLIDAYS).send({ startDate: '2026-12-01' });
    const list = await agentA.get(HOLIDAYS);
    expect(list.body.data.holidays.map((holiday) => holiday.startDate)).toEqual([
      '2026-12-01',
      '2026-12-30',
    ]);
  });

  test.each([
    ['startDate', { startDate: '2026-02-30' }],
    ['startDate', { startDate: undefined }],
    ['endDate', { endDate: '2026-12-23' }],
    ['endDate', { endDate: '2026-13-01' }],
    ['label', { label: 'x'.repeat(61) }],
  ])('rejects a bad %s', async (field, overrides) => {
    const body = { startDate: '2026-12-24', endDate: '2026-12-26', ...overrides };
    expectValidationError(await agentA.post(HOLIDAYS).send(body), field);
  });

  test('a changed end date is checked against the stored start date', async () => {
    const { body } = await agentA.post(HOLIDAYS).send({ startDate: '2026-12-24' });
    const { id } = body.data.holiday;
    expectValidationError(
      await agentA.patch(`${HOLIDAYS}/${id}`).send({ endDate: '2026-12-20' }),
      'endDate',
    );
    expectValidationError(
      await agentA.patch(`${HOLIDAYS}/${id}`).send({ startDate: '2026-12-30' }),
      'endDate',
    );
  });

  test("another user's holiday is a 404 and is not changed or removed", async () => {
    const { body } = await agentA.post(HOLIDAYS).send({ startDate: '2026-12-24', label: 'Mine' });
    const { id } = body.data.holiday;

    expectError(await agentB.patch(`${HOLIDAYS}/${id}`).send({ label: 'Hacked' }), 404);
    expectError(await agentB.delete(`${HOLIDAYS}/${id}`), 404);
    expect((await agentA.get(HOLIDAYS)).body.data.holidays[0].label).toBe('Mine');
    expect((await agentB.get(HOLIDAYS)).body.data.holidays).toEqual([]);
  });
});
