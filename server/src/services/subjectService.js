const AttendanceRecord = require('../models/AttendanceRecord');
const Exam = require('../models/Exam');
const Subject = require('../models/Subject');
const TimetableSlot = require('../models/TimetableSlot');
const AppError = require('../utils/AppError');

// Subjects. Every function takes the signed-in user's own document, and every query is
// filtered by that user.

// Names are compared ignoring case, the same way the unique index does.
const CASE_INSENSITIVE = { locale: 'en', strength: 2 };

// A subject that does not exist and one owned by someone else look the same: 404.
// Also used by the timetable, attendance and exam services.
async function findOwnedSubject(user, subjectId) {
  const subject = await Subject.findOne({ _id: subjectId, user: user._id });
  if (!subject) {
    throw new AppError(404, 'Subject not found');
  }
  return subject;
}

async function rejectDuplicateName(user, name, ownId = null) {
  const existing = await Subject.findOne({ user: user._id, name }).collation(CASE_INSENSITIVE);
  if (existing && String(existing._id) !== String(ownId)) {
    throw new AppError(409, 'You already have a subject with that name');
  }
}

function toSubjectView(subject) {
  return { id: String(subject._id), name: subject.name };
}

async function listSubjects(user) {
  const subjects = await Subject.find({ user: user._id }).sort({ _id: 1 });
  return { subjects: subjects.map(toSubjectView) };
}

async function createSubject(user, { name }) {
  await rejectDuplicateName(user, name);
  const subject = await Subject.create({ user: user._id, name });
  return { subject: toSubjectView(subject) };
}

async function updateSubject(user, subjectId, { name }) {
  const subject = await findOwnedSubject(user, subjectId);
  await rejectDuplicateName(user, name, subject._id);
  subject.name = name;
  await subject.save();
  return { subject: toSubjectView(subject) };
}

// Deletes the subject with its classes, attendance records and exams. The children go
// first, so a failure half way leaves a subject that can simply be deleted again.
async function deleteSubject(user, subjectId) {
  const subject = await findOwnedSubject(user, subjectId);
  const owned = { user: user._id, subject: subject._id };
  await Exam.deleteMany(owned);
  await AttendanceRecord.deleteMany(owned);
  await TimetableSlot.deleteMany(owned);
  await subject.deleteOne();
}

module.exports = {
  findOwnedSubject,
  listSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
};
