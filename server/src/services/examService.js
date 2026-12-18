const Exam = require('../models/Exam');
const Subject = require('../models/Subject');
const AppError = require('../utils/AppError');
const { daysBetween, todayInTimeZone } = require('../utils/dates');
const { findOwnedSubject } = require('./subjectService');

// Exam dates with a countdown. Every function takes the signed-in user's own document,
// and every query is filtered by that user.

async function findOwnedExam(user, examId) {
  const exam = await Exam.findOne({ _id: examId, user: user._id });
  if (!exam) {
    throw new AppError(404, 'Exam not found');
  }
  return exam;
}

// daysLeft counts from today in the user's time zone; it is negative for a past exam.
function toExamView(exam, subjectName, today) {
  return {
    id: String(exam._id),
    subjectId: String(exam.subject),
    subjectName,
    date: exam.date,
    daysLeft: daysBetween(today, exam.date),
  };
}

// Exams from today onward in date order; "all" also lists past ones.
async function listExams(user, { all = false }) {
  const today = todayInTimeZone(user.timeZone);
  const filter = all ? { user: user._id } : { user: user._id, date: { $gte: today } };
  const exams = await Exam.find(filter).sort({ date: 1 });
  const subjects = await Subject.find({ user: user._id }).select('name').lean();
  const names = new Map(subjects.map((subject) => [String(subject._id), subject.name]));
  return { exams: exams.map((exam) => toExamView(exam, names.get(String(exam.subject)), today)) };
}

async function createExam(user, { subjectId, date }) {
  const subject = await findOwnedSubject(user, subjectId);
  const exam = await Exam.create({ user: user._id, subject: subject._id, date });
  return { exam: toExamView(exam, subject.name, todayInTimeZone(user.timeZone)) };
}

// Changes only the fields that were sent.
async function updateExam(user, examId, changes) {
  const exam = await findOwnedExam(user, examId);
  if (changes.subjectId !== undefined) {
    exam.subject = (await findOwnedSubject(user, changes.subjectId))._id;
  }
  if (changes.date !== undefined) exam.date = changes.date;
  await exam.save();

  const subject = await findOwnedSubject(user, exam.subject);
  return { exam: toExamView(exam, subject.name, todayInTimeZone(user.timeZone)) };
}

async function deleteExam(user, examId) {
  const exam = await findOwnedExam(user, examId);
  await exam.deleteOne();
}

module.exports = { listExams, createExam, updateExam, deleteExam };
