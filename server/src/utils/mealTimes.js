// Turns "how many times a day" and "before/after food" into clock times,
// using the user's own meal times (docs/API.md section 12, FR6.3).
// Pure function: same input, same answer.

const OFFSET_MINUTES = 30;
const BEDTIME = '22:00';
const MINUTES_PER_DAY = 24 * 60;

function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

// Wraps past midnight, so 23:50 + 30 minutes is 00:20.
function toTime(totalMinutes) {
  const minutes = ((totalMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

// Which daily slots each frequency uses. "bedtime" is a fixed 22:00, not a meal.
const SLOTS_BY_FREQUENCY = {
  1: ['breakfast'],
  2: ['breakfast', 'dinner'],
  3: ['breakfast', 'lunch', 'dinner'],
  4: ['breakfast', 'lunch', 'dinner', 'bedtime'],
};

function timeForSlot(slot, foodTiming, mealTimes) {
  if (slot === 'bedtime') return BEDTIME;
  const offset = foodTiming === 'before' ? -OFFSET_MINUTES : OFFSET_MINUTES;
  return toTime(toMinutes(mealTimes[slot]) + offset);
}

// frequencyPerDay: 1-4. foodTiming: "before", "after", "bedtime" or "none" ("none" is treated as after).
// mealTimes: { breakfast, lunch, dinner } as "HH:mm".
// Returns sorted, unique "HH:mm" times.
function suggestTimes(frequencyPerDay, foodTiming, mealTimes) {
  const slots = SLOTS_BY_FREQUENCY[frequencyPerDay];
  const times = slots.map((slot, index) => {
    // With "bedtime" the last dose of the day is at 22:00 and earlier ones are after meals.
    const isLast = index === slots.length - 1;
    if (foodTiming === 'bedtime') {
      return isLast ? BEDTIME : timeForSlot(slot, 'after', mealTimes);
    }
    return timeForSlot(slot, foodTiming, mealTimes);
  });
  // A meal 30 minutes before bedtime can land on 22:00 too; keep each time once,
  // because a reminder's times must be unique.
  return [...new Set(times)].sort();
}

module.exports = { suggestTimes };
