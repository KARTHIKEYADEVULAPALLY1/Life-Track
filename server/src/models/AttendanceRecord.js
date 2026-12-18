const mongoose = require('mongoose');

// How one class on one date went. One document per timetable slot per date.
// Fields and rules follow docs/DATABASE.md section 3 (AttendanceRecord).
// "Not in the future", "weekday matches the slot" and "not a holiday" are checked by the
// service, which knows the user's time zone and holidays.
const attendanceRecordSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  // Copied from the slot, so statistics survive timetable edits.
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  slot: { type: mongoose.Schema.Types.ObjectId, ref: 'TimetableSlot', required: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  status: { type: String, required: true, enum: ['attended', 'absent', 'cancelled'] },
});

// One record per class per day. Serves: mark a class once (upsert).
attendanceRecordSchema.index({ slot: 1, date: 1 }, { unique: true });
// Serves: the records for one day (Today).
attendanceRecordSchema.index({ user: 1, date: 1 });
// Serves: per-subject statistics.
attendanceRecordSchema.index({ user: 1, subject: 1 });

module.exports = mongoose.model('AttendanceRecord', attendanceRecordSchema);
