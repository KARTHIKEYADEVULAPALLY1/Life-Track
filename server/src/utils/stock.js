// Medicine stock maths. Pure functions (docs/DATABASE.md section 3, Reminder).

// Stock now, days left and the low-stock flag.
// "tabletsTaken" is the total of the done events marked since the stock count was entered.
// Returns null when stock is not tracked (not medicine, or no stock count entered).
function calculateStock(reminder, tabletsTaken) {
  const medicine = reminder.medicine;
  if (!medicine || medicine.stockCount === null || medicine.stockCount === undefined) return null;

  const current = Math.max(0, medicine.stockCount - tabletsTaken);

  // A one-time reminder has no daily use, so there are no days to count.
  if (reminder.type !== 'recurring') return { current, daysLeft: null, low: false };

  // Tablets per day = tabletsPerIntake x times per day x (weekdays / 7).
  // Dividing by the weekly total last keeps the sum exact.
  const tabletsPerWeek =
    medicine.tabletsPerIntake * reminder.timesOfDay.length * reminder.daysOfWeek.length;
  const daysLeft = Math.floor((current * 7) / tabletsPerWeek);
  return { current, daysLeft, low: daysLeft <= medicine.stockWarningDays };
}

module.exports = { calculateStock };
