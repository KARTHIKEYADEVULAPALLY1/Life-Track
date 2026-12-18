const Reminder = require('../models/Reminder');
const AppError = require('../utils/AppError');
const { addDays, todayInTimeZone } = require('../utils/dates');
const { detectFileType } = require('../utils/fileType');
const { suggestTimes } = require('../utils/mealTimes');
const geminiClient = require('./geminiClient');
const { toReminderViews } = require('./reminderService');

// Prescription reading (docs/API.md section 12, docs/ARCHITECTURE.md section 8).
// Reading a document never touches the database: only confirmMedicines writes,
// and it takes what the user sends after reviewing.

const FOOD_TIMINGS = ['before', 'after', 'bedtime', 'none'];
const MAX_ROWS = 20;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

// --- Checking the AI's answer. It is untrusted input, like anything from outside. ---

function isWholeNumberBetween(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

// An optional text field: missing or null becomes "", anything else must be text within the limit.
// Returns null when the value is not acceptable.
function optionalText(value, maxLength) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text.length <= maxLength ? text : null;
}

// Returns a clean draft row with only the expected plain-text fields, or null to drop it.
function toDraftRow(row) {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return null;

  const name = typeof row.name === 'string' ? row.name.trim() : '';
  const dose = optionalText(row.dose, 40);
  const notes = optionalText(row.notes, 500);
  const duration = row.durationDays ?? null;

  const isValid =
    name.length >= 1 &&
    name.length <= 80 &&
    dose !== null &&
    notes !== null &&
    isWholeNumberBetween(row.frequencyPerDay, 1, 4) &&
    FOOD_TIMINGS.includes(row.foodTiming) &&
    (duration === null || isWholeNumberBetween(duration, 1, 365));
  if (!isValid) return null;

  return {
    name,
    dose,
    frequencyPerDay: row.frequencyPerDay,
    foodTiming: row.foodTiming,
    durationDays: duration,
    notes,
  };
}

// Text that is not JSON, or JSON of the wrong shape, counts as the service failing (502).
function parseAnswer(text) {
  let answer;
  try {
    answer = JSON.parse(text);
  } catch {
    throw new AppError(502, geminiClient.SERVICE_DOWN_MESSAGE);
  }
  if (typeof answer !== 'object' || answer === null || !Array.isArray(answer.medicines)) {
    throw new AppError(502, geminiClient.SERVICE_DOWN_MESSAGE);
  }
  return answer.medicines;
}

// --- Endpoints ---

// Reads one uploaded file and returns a draft for the review screen. Saves nothing.
async function extractMedicines(user, file) {
  if (!file) {
    throw new AppError(400, 'Please choose a file to upload');
  }
  const mimeType = detectFileType(file.buffer);
  if (!mimeType) {
    throw new AppError(422, 'Please upload a JPG, PNG or PDF file');
  }

  const answer = await geminiClient.readPrescription(file.buffer, mimeType);
  const rows = parseAnswer(answer).map(toDraftRow).filter(Boolean).slice(0, MAX_ROWS);
  if (rows.length === 0) {
    throw new AppError(422, "We couldn't read this clearly. Add manually.");
  }

  return {
    fileDeleted: true,
    medicines: rows.map((row) => ({
      ...row,
      suggestedTimes: suggestTimes(row.frequencyPerDay, row.foodTiming, user.mealTimes),
    })),
  };
}

function getSuggestedTimes(user, { frequencyPerDay, foodTiming }) {
  return {
    frequencyPerDay,
    foodTiming,
    suggestedTimes: suggestTimes(frequencyPerDay, foodTiming, user.mealTimes),
  };
}

// Every row has already passed validation, so they are created together:
// one daily medicine reminder per row, from today to today + durationDays - 1.
async function confirmMedicines(user, { medicines }) {
  const now = new Date();
  const today = todayInTimeZone(user.timeZone, now);

  const documents = medicines.map((row) => {
    const stockCount = row.stockCount ?? null;
    return {
      user: user._id,
      title: row.name,
      category: 'medicine',
      type: 'recurring',
      timesOfDay: [...row.times].sort(),
      daysOfWeek: EVERY_DAY,
      startDate: today,
      endDate: addDays(today, row.durationDays - 1),
      notes: row.notes || '',
      medicine: {
        dose: row.dose || '',
        tabletsPerIntake: row.tabletsPerIntake ?? 1,
        stockCount,
        stockSetAt: stockCount === null ? null : now,
      },
    };
  });

  const reminders = await Reminder.insertMany(documents);
  return { reminders: await toReminderViews(user, reminders) };
}

function createdMessage(count) {
  return count === 1 ? '1 reminder created' : `${count} reminders created`;
}

module.exports = { extractMedicines, getSuggestedTimes, confirmMedicines, createdMessage };
