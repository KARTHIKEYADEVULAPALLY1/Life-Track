const mongoose = require('mongoose');

// A subject the user studies. Fields and rules follow docs/DATABASE.md section 3 (Subject).
// The optional subject colour in FR4.1 is not stored in the MVP.
const subjectSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true, minlength: 1, maxlength: 60 },
});

// One subject name per user, ignoring case ("maths" and "Maths" are the same).
// Also serves: list a user's subjects.
subjectSchema.index(
  { user: 1, name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } },
);

module.exports = mongoose.model('Subject', subjectSchema);
