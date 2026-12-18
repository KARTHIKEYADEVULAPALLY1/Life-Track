const Subject = require('../models/Subject');
const TimetableSlot = require('../models/TimetableSlot');
const AppError = require('../utils/AppError');
const { findOwnedSubject } = require('./subjectService');

// The weekly timetable. Every function takes the signed-in user's own document, and every
// query is filtered by that user.

const SLOT_FIELDS = ['dayOfWeek', 'startTime', 'endTime'];

// A slot that does not exist and one owned by someone else look the same: 404.
// Also used by the attendance service.
async function findOwnedSlot(user, slotId) {
  const slot = await TimetableSlot.findOne({ _id: slotId, user: user._id });
  if (!slot) {
    throw new AppError(404, 'Class not found');
  }
  return slot;
}

function toSlotView(slot, subjectName) {
  return {
    id: String(slot._id),
    subjectId: String(slot.subject),
    subjectName,
    dayOfWeek: slot.dayOfWeek,
    startTime: slot.startTime,
    endTime: slot.endTime,
  };
}

async function listSlots(user) {
  const slots = await TimetableSlot.find({ user: user._id }).sort({ dayOfWeek: 1, startTime: 1 });
  const subjects = await Subject.find({ user: user._id }).select('name').lean();
  const names = new Map(subjects.map((subject) => [String(subject._id), subject.name]));
  return { slots: slots.map((slot) => toSlotView(slot, names.get(String(slot.subject)))) };
}

async function createSlot(user, { subjectId, dayOfWeek, startTime, endTime }) {
  const subject = await findOwnedSubject(user, subjectId);
  const slot = await TimetableSlot.create({
    user: user._id,
    subject: subject._id,
    dayOfWeek,
    startTime,
    endTime,
  });
  return { slot: toSlotView(slot, subject.name) };
}

// Changes only the fields that were sent.
async function updateSlot(user, slotId, changes) {
  const slot = await findOwnedSlot(user, slotId);
  if (changes.subjectId !== undefined) {
    slot.subject = (await findOwnedSubject(user, changes.subjectId))._id;
  }
  for (const field of SLOT_FIELDS) {
    if (changes[field] !== undefined) slot[field] = changes[field];
  }
  // "HH:mm" strings compare correctly as text. This covers the case where only one of
  // the two times was sent.
  if (slot.endTime <= slot.startTime) {
    throw new AppError(400, 'Please check the highlighted fields', {
      endTime: 'The end must be later than the start',
    });
  }
  await slot.save();

  const subject = await findOwnedSubject(user, slot.subject);
  return { slot: toSlotView(slot, subject.name) };
}

// Removes the class. Its past attendance records stay and still count for the subject.
async function deleteSlot(user, slotId) {
  const slot = await findOwnedSlot(user, slotId);
  await slot.deleteOne();
}

module.exports = { findOwnedSlot, listSlots, createSlot, updateSlot, deleteSlot };
