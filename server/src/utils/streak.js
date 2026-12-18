const { addDays } = require('./dates');

// The current streak of a habit: how many days in a row the daily target was met.
// A pure function: it reads nothing but its arguments (docs/API.md section 4).
//
// logs: a list of { date: 'YYYY-MM-DD', count } for ONE habit, in any order.
// dailyTarget: the habit's target now. A day is "met" when count >= dailyTarget.
// today: 'YYYY-MM-DD', today's date in the user's time zone.
//
// Today counts only if it is already met. If today is not met yet, the streak is
// counted back from yesterday, because the day is not over and the streak is not broken.
function calculateStreak(logs, dailyTarget, today) {
  const metDates = new Set();
  for (const log of logs) {
    if (log.count >= dailyTarget && log.date <= today) {
      metDates.add(log.date);
    }
  }

  let day = metDates.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (metDates.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

module.exports = { calculateStreak };
