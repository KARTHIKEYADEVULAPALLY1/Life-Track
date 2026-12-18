const { matchedData } = require('express-validator');

const subjectService = require('../services/subjectService');
const { sendSuccess } = require('../utils/respond');

// req.user is the signed-in user, loaded by requireAuth. The id comes from the path and is
// always checked against that user in the service.

async function list(req, res) {
  return sendSuccess(res, await subjectService.listSubjects(req.user), 'OK');
}

async function create(req, res) {
  const data = await subjectService.createSubject(req.user, matchedData(req));
  return sendSuccess(res, data, 'Subject added', 201);
}

async function update(req, res) {
  const { id, name } = matchedData(req);
  const data = await subjectService.updateSubject(req.user, id, { name });
  return sendSuccess(res, data, 'Subject updated');
}

async function remove(req, res) {
  await subjectService.deleteSubject(req.user, req.params.id);
  return sendSuccess(res, null, 'Subject deleted');
}

module.exports = { list, create, update, remove };
