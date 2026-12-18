const Holiday = require('../models/Holiday');
const AppError = require('../utils/AppError');

// Holidays: days with no classes. Every function takes the signed-in user's own document,
// and every query is filtered by that user.

async function findOwnedHoliday(user, holidayId) {
  const holiday = await Holiday.findOne({ _id: holidayId, user: user._id });
  if (!holiday) {
    throw new AppError(404, 'Holiday not found');
  }
  return holiday;
}

function toHolidayView(holiday) {
  return {
    id: String(holiday._id),
    startDate: holiday.startDate,
    endDate: holiday.endDate,
    label: holiday.label,
  };
}

async function listHolidays(user) {
  const holidays = await Holiday.find({ user: user._id }).sort({ startDate: 1 });
  return { holidays: holidays.map(toHolidayView) };
}

// The end date defaults to the start date, so a single day needs only one date.
async function createHoliday(user, { startDate, endDate, label }) {
  const holiday = await Holiday.create({
    user: user._id,
    startDate,
    endDate: endDate || startDate,
    label: label || '',
  });
  return { holiday: toHolidayView(holiday) };
}

// Changes only the fields that were sent. The end date is checked against the start date
// that will be stored, which may be the old one.
async function updateHoliday(user, holidayId, changes) {
  const holiday = await findOwnedHoliday(user, holidayId);
  for (const field of ['startDate', 'endDate', 'label']) {
    if (changes[field] !== undefined) holiday[field] = changes[field];
  }
  if (holiday.endDate < holiday.startDate) {
    throw new AppError(400, 'Please check the highlighted fields', {
      endDate: 'Enter a real date that is not before the start date',
    });
  }
  await holiday.save();
  return { holiday: toHolidayView(holiday) };
}

async function deleteHoliday(user, holidayId) {
  const holiday = await findOwnedHoliday(user, holidayId);
  await holiday.deleteOne();
}

module.exports = { listHolidays, createHoliday, updateHoliday, deleteHoliday };
