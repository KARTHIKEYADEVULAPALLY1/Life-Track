const { calculateStock } = require('../../src/utils/stock');

function medicineReminder(overrides = {}, medicine = {}) {
  return {
    type: 'recurring',
    timesOfDay: ['08:00', '20:00'],
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    medicine: { tabletsPerIntake: 1, stockCount: 30, stockWarningDays: 3, ...medicine },
    ...overrides,
  };
}

test('stock is null when no stock count is entered or the reminder is not medicine', () => {
  expect(calculateStock(medicineReminder({}, { stockCount: null }), 0)).toBeNull();
  expect(calculateStock({ type: 'recurring', medicine: null }, 0)).toBeNull();
});

test('current stock is the count minus the tablets taken since it was set', () => {
  expect(calculateStock(medicineReminder(), 0).current).toBe(30);
  expect(calculateStock(medicineReminder(), 4).current).toBe(26);
  expect(calculateStock(medicineReminder(), 50).current).toBe(0);
});

test('days left is floor(stock / tablets per day)', () => {
  // 2 tablets a day: 30 -> 15 days, 29 -> 14 days (floor).
  expect(calculateStock(medicineReminder(), 0).daysLeft).toBe(15);
  expect(calculateStock(medicineReminder(), 1).daysLeft).toBe(14);
  // Half a tablet at a time: 1 tablet a day, so 30 days.
  expect(calculateStock(medicineReminder({}, { tabletsPerIntake: 0.5 }), 0).daysLeft).toBe(30);
});

test('days left counts only the chosen weekdays', () => {
  // 3 days a week, 1 time a day: 3/7 tablet a day, so 30 tablets last 70 days.
  const reminder = medicineReminder({ timesOfDay: ['08:00'], daysOfWeek: [1, 3, 5] });
  expect(calculateStock(reminder, 0).daysLeft).toBe(70);
});

test('low is true when days left is at or under the warning limit', () => {
  expect(calculateStock(medicineReminder({}, { stockCount: 8 }), 0)).toMatchObject({
    daysLeft: 4,
    low: false,
  });
  expect(calculateStock(medicineReminder({}, { stockCount: 6 }), 0)).toMatchObject({
    daysLeft: 3,
    low: true,
  });
  expect(calculateStock(medicineReminder({}, { stockCount: 0 }), 0)).toMatchObject({
    daysLeft: 0,
    low: true,
  });
});

test('the warning limit is the one set on the reminder', () => {
  const reminder = medicineReminder({}, { stockCount: 20, stockWarningDays: 10 });
  expect(calculateStock(reminder, 0)).toMatchObject({ daysLeft: 10, low: true });
});

test('a one-time medicine reminder has no days left and is never low', () => {
  const reminder = medicineReminder({ type: 'oneTime', timesOfDay: [], daysOfWeek: [] });
  expect(calculateStock(reminder, 0)).toEqual({ current: 30, daysLeft: null, low: false });
  expect(calculateStock(reminder, 30)).toEqual({ current: 0, daysLeft: null, low: false });
});
