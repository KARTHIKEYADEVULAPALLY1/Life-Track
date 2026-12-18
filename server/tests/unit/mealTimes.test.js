const { suggestTimes } = require('../../src/utils/mealTimes');

const meals = { breakfast: '08:00', lunch: '13:00', dinner: '20:00' };

describe('before food: 30 minutes before each meal', () => {
  test.each([
    [1, ['07:30']],
    [2, ['07:30', '19:30']],
    [3, ['07:30', '12:30', '19:30']],
    [4, ['07:30', '12:30', '19:30', '22:00']],
  ])('%i a day', (frequency, expected) => {
    expect(suggestTimes(frequency, 'before', meals)).toEqual(expected);
  });
});

describe('after food: 30 minutes after each meal', () => {
  test.each([
    [1, ['08:30']],
    [2, ['08:30', '20:30']],
    [3, ['08:30', '13:30', '20:30']],
    [4, ['08:30', '13:30', '20:30', '22:00']],
  ])('%i a day', (frequency, expected) => {
    expect(suggestTimes(frequency, 'after', meals)).toEqual(expected);
  });
});

describe('no food timing is treated as after food', () => {
  test.each([
    [1, ['08:30']],
    [2, ['08:30', '20:30']],
    [3, ['08:30', '13:30', '20:30']],
    [4, ['08:30', '13:30', '20:30', '22:00']],
  ])('%i a day', (frequency, expected) => {
    expect(suggestTimes(frequency, 'none', meals)).toEqual(expected);
  });
});

describe('bedtime: last dose at 22:00, earlier ones after meals', () => {
  test.each([
    [1, ['22:00']],
    [2, ['08:30', '22:00']],
    [3, ['08:30', '13:30', '22:00']],
    [4, ['08:30', '13:30', '20:30', '22:00']],
  ])('%i a day', (frequency, expected) => {
    expect(suggestTimes(frequency, 'bedtime', meals)).toEqual(expected);
  });
});

test("uses the user's own meal times", () => {
  const lateMeals = { breakfast: '09:15', lunch: '14:45', dinner: '21:00' };
  expect(suggestTimes(3, 'before', lateMeals)).toEqual(['08:45', '14:15', '20:30']);
});

test('times wrap past midnight and come back sorted', () => {
  const nightMeals = { breakfast: '00:10', lunch: '12:00', dinner: '23:50' };
  // 00:10 - 30 min = 23:40 the day before; 23:50 + 30 min = 00:20.
  expect(suggestTimes(2, 'before', nightMeals)).toEqual(['23:20', '23:40']);
  expect(suggestTimes(2, 'after', nightMeals)).toEqual(['00:20', '00:40']);
});

test('a time that lands on bedtime is kept once, so times stay unique', () => {
  const dinnerAt2130 = { breakfast: '08:00', lunch: '13:00', dinner: '21:30' };
  expect(suggestTimes(4, 'after', dinnerAt2130)).toEqual(['08:30', '13:30', '22:00']);
});
