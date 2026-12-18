const { matchedData } = require('express-validator');

const habitService = require('../services/habitService');
const { sendSuccess } = require('../utils/respond');

// req.user is the signed-in user, loaded by requireAuth. The habit id comes from
// the path and is always checked against that user in the service.
// matchedData returns only the fields that passed validation.

async function list(req, res) {
  const data = await habitService.listHabits(req.user, matchedData(req));
  return sendSuccess(res, data, 'OK');
}

async function create(req, res) {
  const habit = await habitService.createHabit(req.user, matchedData(req));
  return sendSuccess(res, { habit }, 'Habit created', 201);
}

async function update(req, res) {
  const { id, ...changes } = matchedData(req);
  const habit = await habitService.updateHabit(req.user, id, changes);
  return sendSuccess(res, { habit }, 'Habit updated');
}

async function remove(req, res) {
  await habitService.deleteHabit(req.user, req.params.id);
  return sendSuccess(res, null, 'Habit deleted');
}

async function log(req, res) {
  const { id, delta } = matchedData(req);
  const result = await habitService.addToLog(req.user, id, delta);
  return sendSuccess(res, result, 'Logged');
}

async function setLog(req, res) {
  const { id, date, count } = matchedData(req);
  const result = await habitService.setLogCount(req.user, id, date, count);
  return sendSuccess(res, result, 'Log updated');
}

module.exports = { list, create, update, remove, log, setLog };
