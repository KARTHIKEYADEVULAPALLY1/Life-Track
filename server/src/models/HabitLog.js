const mongoose = require('mongoose');

// How much of a habit was done on one day. One document per habit per day.
// Fields and rules follow docs/DATABASE.md section 3 (HabitLog).
const habitLogSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  habit: { type: mongoose.Schema.Types.ObjectId, ref: 'Habit', required: true },
  // "YYYY-MM-DD" in the user's time zone. "Not in the future" is checked by the service,
  // which knows the user's time zone.
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  count: { type: Number, required: true, min: 0, max: 100000 },
});

// One log per habit per day. Also serves: read a habit's recent days for a streak.
habitLogSchema.index({ habit: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('HabitLog', habitLogSchema);
