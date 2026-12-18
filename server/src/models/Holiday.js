const mongoose = require('mongoose');

// A day or a range of days with no classes. Fields and rules follow docs/DATABASE.md
// section 3 (Holiday). The service checks that the dates are real calendar dates.

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// "YYYY-MM-DD" strings compare correctly as text.
function isEndDateValid(endDate) {
  return DATE_PATTERN.test(endDate) && endDate >= this.startDate;
}

const holidaySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  startDate: { type: String, required: true, match: DATE_PATTERN },
  // Equal to startDate for a single day.
  endDate: {
    type: String,
    required: true,
    validate: { validator: isEndDateValid, message: 'The end date cannot be before the start' },
  },
  label: { type: String, trim: true, maxlength: 60, default: '' },
});

// Serves: is this date a holiday; list holidays.
holidaySchema.index({ user: 1, startDate: 1 });

module.exports = mongoose.model('Holiday', holidaySchema);
