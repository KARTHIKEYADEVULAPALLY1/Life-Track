const { matchedData } = require('express-validator');

const holidayService = require('../services/holidayService');
const { sendSuccess } = require('../utils/respond');

async function list(req, res) {
  return sendSuccess(res, await holidayService.listHolidays(req.user), 'OK');
}

async function create(req, res) {
  const data = await holidayService.createHoliday(req.user, matchedData(req));
  return sendSuccess(res, data, 'Holiday added', 201);
}

async function update(req, res) {
  const { id, ...changes } = matchedData(req);
  const data = await holidayService.updateHoliday(req.user, id, changes);
  return sendSuccess(res, data, 'Holiday updated');
}

async function remove(req, res) {
  await holidayService.deleteHoliday(req.user, req.params.id);
  return sendSuccess(res, null, 'Holiday removed');
}

module.exports = { list, create, update, remove };
