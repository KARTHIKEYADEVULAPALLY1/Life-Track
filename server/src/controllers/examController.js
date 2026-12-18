const { matchedData } = require('express-validator');

const examService = require('../services/examService');
const { sendSuccess } = require('../utils/respond');

async function list(req, res) {
  return sendSuccess(res, await examService.listExams(req.user, matchedData(req)), 'OK');
}

async function create(req, res) {
  const data = await examService.createExam(req.user, matchedData(req));
  return sendSuccess(res, data, 'Exam added', 201);
}

async function update(req, res) {
  const { id, ...changes } = matchedData(req);
  const data = await examService.updateExam(req.user, id, changes);
  return sendSuccess(res, data, 'Exam updated');
}

async function remove(req, res) {
  await examService.deleteExam(req.user, req.params.id);
  return sendSuccess(res, null, 'Exam removed');
}

module.exports = { list, create, update, remove };
