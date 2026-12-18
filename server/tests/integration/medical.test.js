const mongoose = require('mongoose');
const request = require('supertest');

const app = require('../../src/app');
const Reminder = require('../../src/models/Reminder');
const { addDays, todayInTimeZone } = require('../../src/utils/dates');
const {
  stubGemini,
  answerWith,
  answerWithText,
  failWithServiceDown,
} = require('../helpers/geminiStub');
const { connectTestDb, clearTestDb, disconnectTestDb } = require('../helpers/testDb');
const {
  registerUser,
  expectError,
  expectStandardShape,
  expectValidationError,
} = require('../helpers/testUsers');

// Prescription reading (docs/API.md section 12). Gemini is always stubbed.
// The "documents" are a few made-up bytes with the right file signature.

jest.setTimeout(30000);

beforeAll(connectTestDb, 180000);
afterEach(async () => {
  jest.restoreAllMocks();
  await clearTestDb();
});
afterAll(disconnectTestDb);

const EXTRACT = '/api/medical/extract';
const SUGGEST = '/api/medical/suggest-times';
const CONFIRM = '/api/medical/confirm';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
const PDF = Buffer.from('%PDF-1.7 sample prescription');
const NOT_ADULT =
  'Reading prescriptions is available for users aged 18 and over. You can still add medicines by hand.';
const UNREADABLE = "We couldn't read this clearly. Add manually.";

function medicine(overrides = {}) {
  return {
    name: 'Paracetamol',
    dose: '500 mg',
    frequencyPerDay: 2,
    foodTiming: 'after',
    durationDays: 5,
    notes: '',
    ...overrides,
  };
}

function confirmRow(overrides = {}) {
  return {
    name: 'Paracetamol',
    dose: '500 mg',
    times: ['08:30', '20:30'],
    durationDays: 5,
    tabletsPerIntake: 1,
    stockCount: 10,
    notes: 'After food',
    ...overrides,
  };
}

async function enableMedicine(agent) {
  const response = await agent.patch('/api/users/me').send({ profiles: ['medicine'] });
  if (response.status !== 200) {
    throw new Error(`Test setup failed: enabling the medicine profile returned ${response.status}`);
  }
}

async function adultWithMedicine() {
  const agent = request.agent(app);
  await registerUser(agent);
  await enableMedicine(agent);
  return agent;
}

function upload(agent, buffer = PNG, fileName = 'prescription.png') {
  return agent.post(EXTRACT).attach('file', buffer, fileName);
}

// How many documents each collection holds right now.
async function countEveryCollection() {
  const collections = await mongoose.connection.db.listCollections().toArray();
  const counts = {};
  for (const { name } of collections) {
    counts[name] = await mongoose.connection.db.collection(name).countDocuments();
  }
  return counts;
}

describe('POST /api/medical/extract', () => {
  test('returns a checked draft with suggested times and fileDeleted', async () => {
    const agent = await adultWithMedicine();
    const stub = stubGemini();
    answerWith(stub, {
      medicines: [
        medicine(),
        medicine({
          name: 'Cetirizine',
          dose: '',
          frequencyPerDay: 1,
          foodTiming: 'bedtime',
          durationDays: null,
        }),
      ],
    });

    const response = await upload(agent);

    expect(response.status).toBe(200);
    expectStandardShape(response.body);
    expect(response.body.message).toBe('Please review before saving');
    expect(response.body.data).toEqual({
      fileDeleted: true,
      medicines: [
        { ...medicine(), suggestedTimes: ['08:30', '20:30'] },
        {
          name: 'Cetirizine',
          dose: '',
          frequencyPerDay: 1,
          foodTiming: 'bedtime',
          durationDays: null,
          notes: '',
          suggestedTimes: ['22:00'],
        },
      ],
    });
    // The real bytes and the type found from them are what is sent.
    expect(stub).toHaveBeenCalledTimes(1);
    expect(stub.mock.calls[0][0].equals(PNG)).toBe(true);
    expect(stub.mock.calls[0][1]).toBe('image/png');
  });

  test('the type comes from the bytes, not the file name', async () => {
    const agent = await adultWithMedicine();
    const stub = stubGemini();
    answerWith(stub, { medicines: [medicine()] });

    const response = await upload(agent, PDF, 'scan.png');

    expect(response.status).toBe(200);
    expect(stub.mock.calls[0][1]).toBe('application/pdf');
  });

  test('extract writes nothing to any collection', async () => {
    const agent = await adultWithMedicine();
    const stub = stubGemini();
    answerWith(stub, { medicines: [medicine()] });
    const before = await countEveryCollection();

    const response = await upload(agent);

    expect(response.status).toBe(200);
    expect(await countEveryCollection()).toEqual(before);
  });

  test('a failed extract writes nothing either', async () => {
    const agent = await adultWithMedicine();
    failWithServiceDown(stubGemini());
    const before = await countEveryCollection();

    await upload(agent);

    expect(await countEveryCollection()).toEqual(before);
  });

  test('rows that fail the draft limits are dropped and extra fields removed', async () => {
    const agent = await adultWithMedicine();
    answerWith(stubGemini(), {
      medicines: [
        medicine({ name: '  Ibuprofen  ', extra: '<b>ignored</b>' }),
        medicine({ name: '' }),
        medicine({ name: 'x'.repeat(81) }),
        medicine({ dose: 'd'.repeat(41) }),
        medicine({ frequencyPerDay: 5 }),
        medicine({ frequencyPerDay: 1.5 }),
        medicine({ foodTiming: 'with food' }),
        medicine({ durationDays: 0 }),
        medicine({ durationDays: 366 }),
        medicine({ notes: 'n'.repeat(501) }),
        'not a row',
        null,
      ],
    });

    const response = await upload(agent);

    expect(response.status).toBe(200);
    expect(response.body.data.medicines).toEqual([
      { ...medicine({ name: 'Ibuprofen' }), suggestedTimes: ['08:30', '20:30'] },
    ]);
  });

  test('at most 20 rows are returned', async () => {
    const agent = await adultWithMedicine();
    const rows = Array.from({ length: 25 }, (_, index) =>
      medicine({ name: `Medicine ${index + 1}` }),
    );
    answerWith(stubGemini(), { medicines: rows });

    const response = await upload(agent);

    expect(response.status).toBe(200);
    expect(response.body.data.medicines).toHaveLength(20);
    expect(response.body.data.medicines[19].name).toBe('Medicine 20');
  });

  test('a Gemini timeout or error is 502 "Try again later."', async () => {
    const agent = await adultWithMedicine();
    failWithServiceDown(stubGemini());

    const response = await upload(agent);

    expectError(response, 502);
    expect(response.body.message).toBe('Try again later.');
  });

  test('an answer that is not JSON is 502', async () => {
    const agent = await adultWithMedicine();
    answerWithText(stubGemini(), 'Sorry, here is the list: Paracetamol');

    expectError(await upload(agent), 502);
  });

  test('JSON of the wrong shape is 502', async () => {
    const agent = await adultWithMedicine();
    const stub = stubGemini();

    answerWith(stub, { items: [medicine()] });
    expectError(await upload(agent), 502);

    answerWith(stub, [medicine()]);
    expectError(await upload(agent), 502);
  });

  test('nothing readable is 422', async () => {
    const agent = await adultWithMedicine();
    const stub = stubGemini();

    answerWith(stub, { medicines: [] });
    let response = await upload(agent);
    expectError(response, 422);
    expect(response.body.message).toBe(UNREADABLE);

    answerWith(stub, { medicines: [medicine({ name: '' }), medicine({ frequencyPerDay: 9 })] });
    response = await upload(agent);
    expectError(response, 422);
    expect(response.body.message).toBe(UNREADABLE);
  });

  test('a file over 5 MB is 413 and Gemini is not called', async () => {
    const agent = await adultWithMedicine();
    const stub = stubGemini();
    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);

    expectError(await upload(agent, big), 413);
    expect(stub).not.toHaveBeenCalled();
  });

  test('a file that is not JPG, PNG or PDF is 422 even with an image name', async () => {
    const agent = await adultWithMedicine();
    const stub = stubGemini();

    const response = await upload(agent, Buffer.from('just some text'), 'photo.png');

    expectError(response, 422);
    expect(stub).not.toHaveBeenCalled();
  });

  test('no file is 400', async () => {
    const agent = await adultWithMedicine();
    expectError(await agent.post(EXTRACT), 400);
    expectError(await agent.post(EXTRACT).field('note', 'no file here'), 400);
  });

  test('more than one file is 400', async () => {
    const agent = await adultWithMedicine();
    const stub = stubGemini();

    const response = await agent
      .post(EXTRACT)
      .attach('file', PNG, 'one.png')
      .attach('file', PDF, 'two.pdf');

    expectError(response, 400);
    expect(stub).not.toHaveBeenCalled();
  });

  test('the sixth extract within an hour is 429 with Retry-After', async () => {
    const agent = await adultWithMedicine();
    answerWith(stubGemini(), { medicines: [medicine()] });

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      expect((await upload(agent)).status).toBe(200);
    }
    const response = await upload(agent);

    expectError(response, 429);
    expect(response.headers['retry-after']).toBeDefined();
  });

  test('the limit is counted per user', async () => {
    const first = await adultWithMedicine();
    answerWith(stubGemini(), { medicines: [medicine()] });
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await upload(first);
    }

    const second = request.agent(app);
    await registerUser(second, { email: 'ravi@example.com', name: 'Ravi' });
    await enableMedicine(second);

    expect((await upload(second)).status).toBe(200);
  });
});

describe('GET /api/medical/suggest-times', () => {
  test('returns the times from the user meal times and saves nothing', async () => {
    const agent = await adultWithMedicine();
    const before = await countEveryCollection();

    const response = await agent.get(SUGGEST).query({ frequencyPerDay: 3, foodTiming: 'before' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        frequencyPerDay: 3,
        foodTiming: 'before',
        suggestedTimes: ['07:30', '12:30', '19:30'],
      },
      message: 'OK',
    });
    expect(await countEveryCollection()).toEqual(before);
  });

  test('follows a change to the meal times', async () => {
    const agent = await adultWithMedicine();
    await agent
      .patch('/api/users/me')
      .send({ mealTimes: { breakfast: '07:00', lunch: '12:00', dinner: '19:00' } });

    const response = await agent.get(SUGGEST).query({ frequencyPerDay: 2, foodTiming: 'none' });

    expect(response.body.data.suggestedTimes).toEqual(['07:30', '19:30']);
  });

  test('rejects a bad frequency or food timing', async () => {
    const agent = await adultWithMedicine();

    expectValidationError(
      await agent.get(SUGGEST).query({ frequencyPerDay: 5, foodTiming: 'after' }),
      'frequencyPerDay',
    );
    expectValidationError(
      await agent.get(SUGGEST).query({ frequencyPerDay: 'two', foodTiming: 'after' }),
      'frequencyPerDay',
    );
    expectValidationError(
      await agent.get(SUGGEST).query({ frequencyPerDay: 2, foodTiming: 'with food' }),
      'foodTiming',
    );
  });
});

describe('POST /api/medical/confirm', () => {
  test('creates daily medicine reminders from today for the duration', async () => {
    const agent = await adultWithMedicine();
    const today = todayInTimeZone('Asia/Kolkata');

    const response = await agent.post(CONFIRM).send({
      medicines: [confirmRow(), { name: 'Vitamin D', times: ['21:00', '09:00'], durationDays: 1 }],
    });

    expect(response.status).toBe(201);
    expectStandardShape(response.body);
    expect(response.body.message).toBe('2 reminders created');
    const [first, second] = response.body.data.reminders;
    expect(first).toMatchObject({
      id: expect.stringMatching(/^[0-9a-f]{24}$/),
      title: 'Paracetamol',
      category: 'medicine',
      type: 'recurring',
      timesOfDay: ['08:30', '20:30'],
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      startDate: today,
      endDate: addDays(today, 4),
      notes: 'After food',
      medicine: { dose: '500 mg', tabletsPerIntake: 1, stockCount: 10, stockWarningDays: 3 },
    });
    expect(second).toMatchObject({
      title: 'Vitamin D',
      timesOfDay: ['09:00', '21:00'],
      startDate: today,
      endDate: today,
      notes: '',
      medicine: { dose: '', tabletsPerIntake: 1, stockCount: null },
    });

    const saved = await Reminder.findById(first.id);
    expect(saved.medicine.stockSetAt).toBeInstanceOf(Date);
    expect(await Reminder.countDocuments()).toBe(2);
  });

  test('one reminder uses the singular message', async () => {
    const agent = await adultWithMedicine();
    const response = await agent.post(CONFIRM).send({ medicines: [confirmRow()] });
    expect(response.status).toBe(201);
    expect(response.body.message).toBe('1 reminder created');
  });

  test('the reminders belong to the signed-in user only', async () => {
    const agent = await adultWithMedicine();
    await agent
      .post(CONFIRM)
      .send({ medicines: [confirmRow({ user: '66b2000000000000000000b9' })] });

    const other = request.agent(app);
    await registerUser(other, { email: 'ravi@example.com', name: 'Ravi' });
    const list = await other.get('/api/reminders');

    expect(list.body.data.reminders).toEqual([]);
  });

  test.each([
    ['name', { name: '' }],
    ['name', { name: 'x'.repeat(81) }],
    ['dose', { dose: 'd'.repeat(41) }],
    ['times', { times: [] }],
    ['times', { times: ['08:30', '08:30'] }],
    ['times', { times: ['8:30'] }],
    ['times', { times: ['01:00', '02:00', '03:00', '04:00', '05:00', '06:00', '07:00'] }],
    ['durationDays', { durationDays: 0 }],
    ['durationDays', { durationDays: 366 }],
    ['durationDays', { durationDays: null }],
    ['tabletsPerIntake', { tabletsPerIntake: 0.1 }],
    ['stockCount', { stockCount: 10001 }],
    ['notes', { notes: 'n'.repeat(501) }],
  ])('one bad row (%s) fails the whole request and creates nothing', async (field, change) => {
    const agent = await adultWithMedicine();

    const response = await agent
      .post(CONFIRM)
      .send({ medicines: [confirmRow(), confirmRow(change)] });

    expectValidationError(response, 'medicines');
    expect(Object.keys(response.body.data.fields)).toEqual([`medicines[1].${field}`]);
    expect(await Reminder.countDocuments()).toBe(0);
  });

  test('needs 1 to 20 medicines', async () => {
    const agent = await adultWithMedicine();

    expectValidationError(await agent.post(CONFIRM).send({ medicines: [] }), 'medicines');
    expectValidationError(await agent.post(CONFIRM).send({}), 'medicines');
    const tooMany = Array.from({ length: 21 }, () => confirmRow());
    expectValidationError(await agent.post(CONFIRM).send({ medicines: tooMany }), 'medicines');
    expect(await Reminder.countDocuments()).toBe(0);
  });
});

describe('who can use the medical endpoints', () => {
  const calls = [
    ['extract', (agent) => upload(agent)],
    [
      'suggest-times',
      (agent) => agent.get(SUGGEST).query({ frequencyPerDay: 1, foodTiming: 'after' }),
    ],
    ['confirm', (agent) => agent.post(CONFIRM).send({ medicines: [confirmRow()] })],
  ];

  test.each(calls)('%s needs a signed-in user (401)', async (_name, call) => {
    expectError(await call(request(app)), 401);
  });

  test.each(calls)(
    '%s is 403 for a non-adult, even with the Medicine profile',
    async (_name, call) => {
      const stub = stubGemini();
      const agent = request.agent(app);
      await registerUser(agent, { isAdult: false });
      await enableMedicine(agent);

      const response = await call(agent);

      expectError(response, 403);
      expect(response.body.message).toBe(NOT_ADULT);
      expect(stub).not.toHaveBeenCalled();
      expect(await Reminder.countDocuments()).toBe(0);
    },
  );

  test.each(calls)(
    '%s checks age before the profile: non-adult without it is 403',
    async (_name, call) => {
      const agent = request.agent(app);
      await registerUser(agent, { isAdult: false });

      expectError(await call(agent), 403);
    },
  );

  test.each(calls)('%s is 404 for an adult without the Medicine profile', async (_name, call) => {
    const stub = stubGemini();
    const agent = request.agent(app);
    await registerUser(agent);

    expectError(await call(agent), 404);
    expect(stub).not.toHaveBeenCalled();
  });
});
