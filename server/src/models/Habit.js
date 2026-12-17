const mongoose = require('mongoose');

// A daily habit with a target, for example "Water, 8 glasses".
// Fields and rules follow docs/DATABASE.md section 3 (Habit).
const habitSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 60 },
    unit: { type: String, required: true, trim: true, minlength: 1, maxlength: 20 },
    dailyTarget: {
      type: Number,
      required: true,
      max: 10000,
      validate: { validator: (value) => value > 0, message: 'Must be greater than 0' },
    },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

// Serves: list a user's habits (Habits page, Today).
habitSchema.index({ user: 1, active: 1 });

module.exports = mongoose.model('Habit', habitSchema);
