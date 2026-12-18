const mongoose = require('mongoose');

const { isValidTimeOfDay } = require('../utils/dates');

// One class in the weekly timetable. Fields and rules follow docs/DATABASE.md
// section 3 (TimetableSlot).

// "HH:mm" strings compare correctly as text.
function isEndAfterStart(endTime) {
  return isValidTimeOfDay(endTime) && endTime > this.startTime;
}

const timetableSlotSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // The service checks that the subject belongs to the same user.
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  // 0 = Sunday ... 6 = Saturday.
  dayOfWeek: {
    type: Number,
    required: true,
    min: 0,
    max: 6,
    validate: { validator: Number.isInteger, message: 'Must be a whole number' },
  },
  startTime: {
    type: String,
    required: true,
    validate: { validator: isValidTimeOfDay, message: 'Times must be HH:mm' },
  },
  endTime: {
    type: String,
    required: true,
    validate: { validator: isEndAfterStart, message: 'The end must be later than the start' },
  },
});

// Serves: the classes for one weekday, in time order.
timetableSlotSchema.index({ user: 1, dayOfWeek: 1, startTime: 1 });

module.exports = mongoose.model('TimetableSlot', timetableSlotSchema);
