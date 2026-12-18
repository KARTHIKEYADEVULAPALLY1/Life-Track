const mongoose = require('mongoose');

// An exam date for a subject. Fields and rules follow docs/DATABASE.md section 3 (Exam).
const examSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
});

// Serves: upcoming exams in date order.
examSchema.index({ user: 1, date: 1 });

module.exports = mongoose.model('Exam', examSchema);
