const Reminder = require('../models/Reminder');
const ReminderEvent = require('../models/ReminderEvent');
const AppError = require('../utils/AppError');
const { addDays, todayInTimeZone } = require('../utils/dates');
const { buildIcs, icsFileName } = require('../utils/ics');
const {
  dayBounds,
  firstScheduledDate,
  isOccurrence,
  occurrencesInRange,
  occurrencesOnDate,
} = require('../utils/recurrence');
const { calculateStock } = require('../utils/stock');

// Reminders, their occurrences and the done/skipped marks. Every function takes the
// signed-in user's own document, and every query is filtered by that user.

const RECENT_DAYS = 14;
const MEDICINE_FIELDS = ['dose', 'tabletsPerIntake', 'stockCount', 'stockWarningDays'];
const RECURRING_FIELDS = ['timesOfDay', 'daysOfWeek', 'startDate', 'endDate'];
const PLAIN_FIELDS = ['title', 'notes', 'timesOfDay', 'daysOfWeek', 'startDate', 'endDate'];

function fieldError(field, message) {
  return new AppError(400, 'Please check the highlighted fields', { [field]: message });
}

// A reminder that does not exist and one owned by someone else look the same: 404.
async function findOwnedReminder(user, reminderId) {
  const reminder = await Reminder.findOne({ _id: reminderId, user: user._id });
  if (!reminder) {
    throw new AppError(404, 'Reminder not found');
  }
  return reminder;
}

// Stock for each medicine reminder that has a stock count, keyed by reminder id.
// Current stock = the count the user entered minus the tablets of the done marks made
// since then. Computed on every read and never stored.
async function loadStocks(user, reminders) {
  const stocks = new Map();
  const tracked = reminders.filter(
    (reminder) =>
      reminder.medicine !== null &&
      reminder.medicine !== undefined &&
      reminder.medicine.stockCount !== null &&
      reminder.medicine.stockCount !== undefined,
  );
  if (tracked.length === 0) return stocks;

  const events = await ReminderEvent.find({
    user: user._id,
    reminder: { $in: tracked.map((reminder) => reminder._id) },
    status: 'done',
    tabletsTaken: { $gt: 0 },
  })
    .select('reminder markedAt tabletsTaken')
    .lean();

  for (const reminder of tracked) {
    const since = reminder.medicine.stockSetAt;
    const taken = events
      .filter((event) => String(event.reminder) === String(reminder._id))
      .filter((event) => !since || event.markedAt >= since)
      .reduce((total, event) => total + event.tabletsTaken, 0);
    stocks.set(String(reminder._id), calculateStock(reminder, taken));
  }
  return stocks;
}

async function loadStock(user, reminder) {
  const stocks = await loadStocks(user, [reminder]);
  return stocks.get(String(reminder._id)) || null;
}

// The reminder as the API returns it (docs/API.md section 5).
function toReminderView(reminder, stock) {
  const medicine = reminder.medicine
    ? {
        dose: reminder.medicine.dose || '',
        tabletsPerIntake: reminder.medicine.tabletsPerIntake,
        stockCount: reminder.medicine.stockCount,
        stockWarningDays: reminder.medicine.stockWarningDays,
      }
    : null;
  return {
    id: String(reminder._id),
    title: reminder.title,
    category: reminder.category,
    type: reminder.type,
    timesOfDay: [...reminder.timesOfDay],
    daysOfWeek: [...reminder.daysOfWeek],
    startDate: reminder.startDate,
    endDate: reminder.endDate,
    oneTimeAt: reminder.oneTimeAt ? reminder.oneTimeAt.toISOString() : null,
    notes: reminder.notes,
    medicine,
    stock,
  };
}

async function toReminderViewWithStock(user, reminder) {
  return toReminderView(reminder, await loadStock(user, reminder));
}

// Starts from the stored medicine details and applies the fields that were sent.
// Sending a stock count starts a new count from now: the server sets the stock date.
function buildMedicine(existing, sent, now) {
  const medicine = { ...existing };
  for (const field of MEDICINE_FIELDS) {
    if (sent[field] !== undefined) medicine[field] = sent[field];
  }
  if (sent.stockCount !== undefined) {
    medicine.stockSetAt = sent.stockCount === null ? null : now;
  }
  return medicine;
}

// Several reminders as the API returns them, each with its stock.
async function toReminderViews(user, reminders) {
  const stocks = await loadStocks(user, reminders);
  return reminders.map((reminder) =>
    toReminderView(reminder, stocks.get(String(reminder._id)) || null),
  );
}

async function listReminders(user, { category }) {
  const filter = category ? { user: user._id, category: { $in: category } } : { user: user._id };
  const reminders = await Reminder.find(filter).sort({ createdAt: 1 });
  return { reminders: await toReminderViews(user, reminders) };
}

async function createReminder(user, input) {
  const fields = {
    user: user._id,
    title: input.title,
    category: input.category,
    type: input.type,
    notes: input.notes || '',
  };
  if (input.type === 'recurring') {
    Object.assign(fields, {
      timesOfDay: input.timesOfDay,
      daysOfWeek: input.daysOfWeek,
      startDate: input.startDate,
      endDate: input.endDate ?? null,
    });
  } else {
    fields.oneTimeAt = input.oneTimeAt;
  }
  if (input.category === 'medicine') {
    fields.medicine = buildMedicine({}, input.medicine, new Date());
  }

  const reminder = await Reminder.create(fields);
  return { reminder: await toReminderViewWithStock(user, reminder) };
}

// Fields that belong to one type of reminder cannot be sent for the other.
function rejectWrongTypeFields(reminder, changes) {
  const wrongFields = reminder.type === 'recurring' ? ['oneTimeAt'] : RECURRING_FIELDS;
  for (const field of wrongFields) {
    if (changes[field] !== undefined) {
      const kind = reminder.type === 'recurring' ? 'one-time' : 'recurring';
      throw fieldError(field, `Only ${kind} reminders have this`);
    }
  }
}

function applyMedicineChanges(reminder, changes, now) {
  const category = changes.category || reminder.category;
  if (category !== 'medicine') {
    if (changes.medicine) {
      throw fieldError('medicine', 'Medicine details are only for medicine reminders');
    }
    reminder.medicine = null;
  } else if (changes.medicine) {
    const existing = reminder.medicine ? reminder.medicine.toObject() : {};
    reminder.medicine = buildMedicine(existing, changes.medicine, now);
  } else if (!reminder.medicine) {
    throw fieldError('medicine', 'Add the medicine details');
  }
}

// Changes only the fields that were sent. The type can never change.
async function updateReminder(user, reminderId, changes) {
  const reminder = await findOwnedReminder(user, reminderId);
  if (changes.type !== undefined && changes.type !== reminder.type) {
    throw fieldError('type', 'The type cannot be changed');
  }
  rejectWrongTypeFields(reminder, changes);

  for (const field of PLAIN_FIELDS) {
    if (changes[field] !== undefined) reminder[field] = changes[field];
  }
  if (changes.oneTimeAt !== undefined) reminder.oneTimeAt = changes.oneTimeAt;
  if (reminder.type === 'recurring' && reminder.endDate && reminder.endDate < reminder.startDate) {
    throw fieldError('endDate', 'The end date cannot be before the start date');
  }

  applyMedicineChanges(reminder, changes, new Date());
  reminder.category = changes.category || reminder.category;
  await reminder.save();
  return { reminder: await toReminderViewWithStock(user, reminder) };
}

// The reminder, plus its last 14 days of occurrences, newest first.
async function getReminder(user, reminderId) {
  const reminder = await findOwnedReminder(user, reminderId);
  const now = new Date();
  const today = todayInTimeZone(user.timeZone, now);
  const fromDate = addDays(today, -(RECENT_DAYS - 1));

  const events = await ReminderEvent.find({
    user: user._id,
    reminder: reminder._id,
    scheduledAt: { $gte: dayBounds(fromDate, user.timeZone).start, $lte: now },
  })
    .select('scheduledAt status')
    .lean();

  const recentEvents = occurrencesInRange(reminder, events, fromDate, today, user.timeZone, now)
    .filter((occurrence) => occurrence.scheduledAt <= now)
    .reverse()
    .map((occurrence) => ({
      scheduledAt: occurrence.scheduledAt.toISOString(),
      localTime: occurrence.localTime,
      status: occurrence.status,
    }));

  return { reminder: await toReminderViewWithStock(user, reminder), recentEvents };
}

// Deletes the reminder and its events. The events go first, so a failure half way
// leaves a reminder that can simply be deleted again.
async function deleteReminder(user, reminderId) {
  const reminder = await findOwnedReminder(user, reminderId);
  await ReminderEvent.deleteMany({ reminder: reminder._id, user: user._id });
  await reminder.deleteOne();
}

// Every occurrence on one local day (default today), in time order.
async function listOccurrences(user, { date }) {
  const now = new Date();
  const day = date || todayInTimeZone(user.timeZone, now);
  const { start, end } = dayBounds(day, user.timeZone);

  const reminders = await Reminder.find({ user: user._id });
  const events = await ReminderEvent.find({
    user: user._id,
    reminder: { $in: reminders.map((reminder) => reminder._id) },
    scheduledAt: { $gte: start, $lt: end },
  })
    .select('reminder scheduledAt status')
    .lean();
  const stocks = await loadStocks(user, reminders);

  const occurrences = [];
  for (const reminder of reminders) {
    const reminderEvents = events.filter(
      (event) => String(event.reminder) === String(reminder._id),
    );
    for (const occurrence of occurrencesOnDate(reminder, reminderEvents, day, user.timeZone, now)) {
      occurrences.push({
        reminderId: String(reminder._id),
        title: reminder.title,
        category: reminder.category,
        scheduledAt: occurrence.scheduledAt.toISOString(),
        localTime: occurrence.localTime,
        status: occurrence.status,
        stock: stocks.get(String(reminder._id)) || null,
      });
    }
  }
  occurrences.sort((first, second) => first.scheduledAt.localeCompare(second.scheduledAt));
  return { date: day, occurrences };
}

// Saves a mark in one database step. Two identical requests at the same moment can both
// try to create it; the loser hits the unique index and repeats, which now updates.
async function saveMark(reminder, user, scheduledAt, status, tabletsTaken) {
  const attempt = () =>
    ReminderEvent.findOneAndUpdate(
      { reminder: reminder._id, scheduledAt },
      { $set: { user: user._id, status, markedAt: new Date(), tabletsTaken } },
      { upsert: true, returnDocument: 'after' },
    );
  try {
    return await attempt();
  } catch (error) {
    if (error.code !== 11000) throw error;
    return attempt();
  }
}

// The one-tap action: done, skipped, or pending (Undo, which removes the mark).
// Sending the same request twice leaves the same result.
async function setEvent(user, reminderId, { scheduledAt, status }) {
  const reminder = await findOwnedReminder(user, reminderId);

  // A mark made before a schedule edit can still be changed or undone.
  const existing = await ReminderEvent.exists({
    reminder: reminder._id,
    user: user._id,
    scheduledAt,
  });
  if (!existing && !isOccurrence(reminder, scheduledAt, user.timeZone)) {
    throw new AppError(422, 'That is not a time this reminder is due');
  }

  if (status === 'pending') {
    await ReminderEvent.deleteOne({ reminder: reminder._id, user: user._id, scheduledAt });
  } else {
    const takesTablets = status === 'done' && reminder.category === 'medicine';
    const tabletsTaken = takesTablets ? reminder.medicine.tabletsPerIntake : 0;
    await saveMark(reminder, user, scheduledAt, status, tabletsTaken);
  }

  return {
    reminderId: String(reminder._id),
    scheduledAt: scheduledAt.toISOString(),
    status,
    stock: await loadStock(user, reminder),
  };
}

// The calendar file and its download name.
async function getIcs(user, reminderId) {
  const reminder = await findOwnedReminder(user, reminderId);
  if (reminder.type === 'recurring' && firstScheduledDate(reminder) === null) {
    throw new AppError(422, 'This reminder has no dates to add to a calendar');
  }
  return {
    fileName: icsFileName(reminder.title),
    content: buildIcs(reminder, user.timeZone),
  };
}

module.exports = {
  toReminderViews,
  listReminders,
  createReminder,
  getReminder,
  updateReminder,
  deleteReminder,
  listOccurrences,
  setEvent,
  getIcs,
};
