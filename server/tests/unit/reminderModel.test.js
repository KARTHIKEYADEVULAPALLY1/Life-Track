const mongoose = require('mongoose');
const Reminder = require('../../src/models/Reminder');

async function validationMessage(fields) {
  const reminder = new Reminder({
    user: new mongoose.Types.ObjectId(),
    title: 'Gym',
    category: 'gym',
    type: 'recurring',
    timesOfDay: ['18:00'],
    daysOfWeek: [1, 2, 3, 4, 5, 6],
    startDate: '2026-12-18',
    ...fields,
  });
  try {
    await reminder.validate();
    return 'valid';
  } catch (error) {
    return error.message;
  }
}

test('a reminder is accepted only when it follows the DATABASE.md rules', async () => {
  expect(await validationMessage({})).toBe('valid');
  expect(await validationMessage({ medicine: { dose: '5 mg' } })).toMatch(
    /medicine reminders only/,
  );
  expect(await validationMessage({ category: 'medicine' })).toMatch(/needs its medicine details/);
  expect(await validationMessage({ category: 'medicine', medicine: {} })).toBe('valid');
  expect(await validationMessage({ timesOfDay: [] })).toMatch(/HH:mm/);
  expect(await validationMessage({ daysOfWeek: [7] })).toMatch(/weekdays/);
  expect(await validationMessage({ startDate: null })).toMatch(/start date/);
  expect(await validationMessage({ endDate: '2026-12-01' })).toMatch(/end date/);
  expect(await validationMessage({ type: 'oneTime' })).not.toBe('valid');
  expect(
    await validationMessage({
      type: 'oneTime',
      timesOfDay: [],
      daysOfWeek: [],
      startDate: null,
      oneTimeAt: new Date(),
    }),
  ).toBe('valid');
});
