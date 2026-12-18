const { matchedData } = require('express-validator');

const timetableService = require('../services/timetableService');
const { sendSuccess } = require('../utils/respond');

async function list(req, res) {
  return sendSuccess(res, await timetableService.listSlots(req.user), 'OK');
}

async function create(req, res) {
  const data = await timetableService.createSlot(req.user, matchedData(req));
  return sendSuccess(res, data, 'Class added', 201);
}

async function update(req, res) {
  const { id, ...changes } = matchedData(req);
  const data = await timetableService.updateSlot(req.user, id, changes);
  return sendSuccess(res, data, 'Class updated');
}

async function remove(req, res) {
  await timetableService.deleteSlot(req.user, req.params.id);
  return sendSuccess(res, null, 'Class removed');
}

module.exports = { list, create, update, remove };
