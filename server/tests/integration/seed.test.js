const request = require('supertest');

const app = require('../../src/app');
const Habit = require('../../src/models/Habit');
const Reminder = require('../../src/models/Reminder');
const User = require('../../src/models/User');
const { seedDemoData, DEMO_EMAIL } = require('../../src/scripts/seed');
const { addDays, todayInTimeZone } = require('../../src/utils/dates');
const { connectTestDb, clearTestDb, disconnectTestDb } = require('../helpers/testDb');
const { registerUser } = require('../helpers/testUsers');

// The demo seed script (docs/DATABASE.md section 7), run against the in-memory database.

// Password hashing is slow on purpose, so allow more than Jest's default 5 seconds.
jest.setTimeout(30000);

beforeAll(connectTestDb, 180000);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

const PASSWORD = 'demo-password-for-tests';
const TODAY = () => todayInTimeZone('Asia/Kolkata');

async function loginAsDemo() {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/auth/login')
    .send({ email: DEMO_EMAIL, password: PASSWORD });
  expect(response.status).toBe(200);
  return agent;
}

describe('seedDemoData', () => {
  let summary;

  beforeEach(async () => {
    summary = await seedDemoData({ password: PASSWORD });
  });

  test('creates the demo user as an adult with onboarding done and all four profiles', async () => {
    const agent = await loginAsDemo();

    const { user } = (await agent.get('/api/auth/me')).body.data;

    expect(user).toMatchObject({
      name: 'Demo Student',
      email: DEMO_EMAIL,
      timeZone: 'Asia/Kolkata',
      isAdult: true,
      onboardingCompleted: true,
      mealTimes: { breakfast: '08:00', lunch: '13:00', dinner: '20:00' },
    });
    expect([...user.profiles].sort()).toEqual(['fitness', 'medicine', 'skinHair', 'student']);
  });

  test('the summary has counts and the email, and never the password', () => {
    expect(summary).toMatchObject({
      email: DEMO_EMAIL,
      habits: 3,
      subjects: 3,
      classesInTimetable: 11,
      holidays: 2,
      exams: 2,
      reminders: 5,
    });
    expect(JSON.stringify(summary)).not.toContain(PASSWORD);
  });

  test('Water has a visible streak and a part-filled bar today', async () => {
    const agent = await loginAsDemo();

    const { habits } = (await agent.get('/api/habits')).body.data;
    const water = habits.find((habit) => habit.name === 'Water');

    expect(water).toMatchObject({ count: 5, targetMet: false, streak: 6 });
    expect(habits.find((habit) => habit.name === 'Walk').count).toBe(1.2);
  });

  test('attendance: Maths high, Programming around 80, Physics below the threshold', async () => {
    const agent = await loginAsDemo();

    const { subjects, overall } = (await agent.get('/api/attendance/stats')).body.data;
    const percentage = (name) =>
      subjects.find((subject) => subject.subjectName === name).percentage;

    expect(percentage('Maths')).toBeGreaterThanOrEqual(85);
    expect(percentage('Programming')).toBeGreaterThanOrEqual(78);
    expect(percentage('Programming')).toBeLessThan(95);
    expect(percentage('Physics')).toBeLessThan(75);
    expect(subjects.find((subject) => subject.subjectName === 'Physics').belowBuffer).toBe(true);
    expect(overall.cancelled).toBe(1);
  });

  test('two exams (5 and 12 days away), a booking in 3 days and a low-stock medicine', async () => {
    const agent = await loginAsDemo();

    const { data } = (await agent.get('/api/dashboard/today')).body;

    expect(data.countdowns.map((item) => [item.kind, item.title, item.daysLeft])).toEqual([
      ['reminder', 'Dentist appointment', 3],
      ['exam', 'Physics exam', 5],
      ['exam', 'Maths exam', 12],
    ]);
    expect(data.countdowns[0].date).toBe(addDays(TODAY(), 3));
    expect(data.nudges).toContainEqual(
      expect.objectContaining({
        type: 'stockLow',
        message: expect.stringContaining('Paracetamol'),
      }),
    );
    expect(data.nudges).toContainEqual(
      expect.objectContaining({
        type: 'attendanceLow',
        message: expect.stringContaining('Physics'),
      }),
    );
  });

  test('the medicine reminder is twice a day after meals, one tablet, stock 5', async () => {
    const agent = await loginAsDemo();

    const { reminders } = (await agent.get('/api/reminders')).body.data;
    const medicine = reminders.find((reminder) => reminder.category === 'medicine');

    expect(medicine).toMatchObject({
      title: 'Paracetamol 500 mg',
      timesOfDay: ['08:30', '20:30'],
      medicine: { tabletsPerIntake: 1, stockWarningDays: 3 },
    });
    expect(medicine.stock.low).toBe(true);
  });

  test("today's marks in the summary match what the dashboard shows", async () => {
    const agent = await loginAsDemo();

    const { reminders } = (await agent.get('/api/dashboard/today')).body.data;
    const count = (status) => reminders.filter((item) => item.status === status).length;

    expect(count('done')).toBe(summary.todaysMarks.done);
    expect(count('skipped')).toBe(summary.todaysMarks.skipped);
    expect(count('missed')).toBe(summary.todaysMarks.missed);
  });
});

describe('running the seed again, and other users', () => {
  test('recreates the demo data without duplicating it and leaves other users alone', async () => {
    await registerUser(request.agent(app), { name: 'Bala', email: 'bala@example.com' });
    const other = await User.findOne({ email: 'bala@example.com' });
    await Habit.create({ user: other._id, name: 'Read', unit: 'pages', dailyTarget: 10 });

    await seedDemoData({ password: PASSWORD });
    await seedDemoData({ password: PASSWORD });

    expect(await User.countDocuments({ email: DEMO_EMAIL })).toBe(1);
    const demo = await User.findOne({ email: DEMO_EMAIL });
    expect(await Habit.countDocuments({ user: demo._id })).toBe(3);
    expect(await Reminder.countDocuments({ user: demo._id })).toBe(5);
    expect(await Habit.countDocuments({ user: other._id })).toBe(1);
  });

  test('refuses to run when NODE_ENV is production, and changes nothing', async () => {
    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await expect(seedDemoData({ password: PASSWORD })).rejects.toThrow('production');
    } finally {
      process.env.NODE_ENV = original;
    }

    expect(await User.countDocuments({ email: DEMO_EMAIL })).toBe(0);
  });
});
