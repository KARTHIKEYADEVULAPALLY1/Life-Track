const mongoose = require('mongoose');

// A mark on one occurrence of a reminder: done or skipped.
// "Pending" is never stored: undoing a mark deletes the event.
// Fields and rules follow docs/DATABASE.md section 3 (ReminderEvent).
const reminderEventSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reminder: { type: mongoose.Schema.Types.ObjectId, ref: 'Reminder', required: true },
  // The moment of the occurrence in UTC. The service checks it is a real occurrence.
  scheduledAt: { type: Date, required: true },
  status: { type: String, required: true, enum: ['done', 'skipped'] },
  // Set by the server on every write.
  markedAt: { type: Date, required: true, default: Date.now },
  // Tablets used by a done medicine reminder; 0 otherwise. Used for the stock count.
  tabletsTaken: { type: Number, default: 0, min: 0 },
});

// One mark per occurrence. Also serves: read a reminder's events.
reminderEventSchema.index({ reminder: 1, scheduledAt: 1 }, { unique: true });

module.exports = mongoose.model('ReminderEvent', reminderEventSchema);
