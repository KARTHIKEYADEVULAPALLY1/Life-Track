const { body } = require('express-validator');

const { PROFILE_NAMES } = require('../config/presets');
const { isValidTimeZone, isValidTimeOfDay, areMealTimesInOrder } = require('../utils/dates');

// Rules for docs/API.md section 3. Each message is shown next to its field.

const MEAL_NAMES = ['breakfast', 'lunch', 'dinner'];

// The order is checked only once all three times are valid, so the user
// sees one clear message per problem.
function areMealTimesUsable(mealTimes) {
  if (typeof mealTimes !== 'object' || mealTimes === null) return false;
  const allValid = MEAL_NAMES.every((meal) => isValidTimeOfDay(mealTimes[meal]));
  return !allValid || areMealTimesInOrder(mealTimes);
}

function hasAllMealTimes(mealTimes) {
  if (typeof mealTimes !== 'object' || mealTimes === null) return false;
  return MEAL_NAMES.every((meal) => isValidTimeOfDay(mealTimes[meal]));
}

function isProfileList(profiles) {
  if (!Array.isArray(profiles)) return false;
  const allKnown = profiles.every((profile) => PROFILE_NAMES.includes(profile));
  return allKnown && new Set(profiles).size === profiles.length;
}

function isWholeNumberFrom1To100(value) {
  return Number.isInteger(value) && value >= 1 && value <= 100;
}

const MEAL_TIME_MESSAGE = 'Enter a time as HH:mm';
const ALL_MEAL_TIMES_MESSAGE = 'Enter breakfast, lunch and dinner times as HH:mm';
const MEAL_ORDER_MESSAGE = 'Meal times must be in the order breakfast, lunch, dinner';
const PROFILES_MESSAGE = 'Choose from the listed profiles';

const onboardingRules = [
  ...MEAL_NAMES.map((meal) =>
    body(`mealTimes.${meal}`).custom(isValidTimeOfDay).withMessage(MEAL_TIME_MESSAGE),
  ),
  body('mealTimes').custom(areMealTimesUsable).withMessage(MEAL_ORDER_MESSAGE),
  body('profiles').custom(isProfileList).withMessage(PROFILES_MESSAGE),
];

// PATCH accepts any subset: a field that is not sent is not checked.
// When mealTimes is sent, all three times must come with it.
const settingsRules = [
  body('name')
    .optional()
    .isString()
    .withMessage('Enter your name')
    .bail()
    .trim()
    .isLength({ min: 1, max: 80 })
    .withMessage('Enter a name of 1 to 80 characters'),
  // One rule on the whole object. Separate rules for mealTimes.breakfast and so on
  // would add an empty mealTimes to the validated data even when none was sent,
  // and saving that would reset the user's meal times.
  body('mealTimes')
    .optional()
    .custom(hasAllMealTimes)
    .withMessage(ALL_MEAL_TIMES_MESSAGE)
    .bail()
    .custom(areMealTimesInOrder)
    .withMessage(MEAL_ORDER_MESSAGE),
  body('profiles').optional().custom(isProfileList).withMessage(PROFILES_MESSAGE),
  body('attendanceThreshold')
    .optional()
    .custom(isWholeNumberFrom1To100)
    .withMessage('Enter a whole number from 1 to 100'),
  body('timeZone')
    .optional()
    .custom(isValidTimeZone)
    .withMessage('Your time zone was not recognised'),
];

module.exports = { onboardingRules, settingsRules };
