const { matchedData } = require('express-validator');

const attendanceService = require('../services/attendanceService');
const { sendSuccess } = require('../utils/respond');

// req.user is the signed-in user, loaded by requireAuth. The slot and subject ids are
// always checked against that user in the service.

async function today(req, res) {
  const data = await attendanceService.getDay(req.user, matchedData(req));
  return sendSuccess(res, data, 'OK');
}

async function mark(req, res) {
  const { data, message } = await attendanceService.markClass(req.user, matchedData(req));
  return sendSuccess(res, data, message);
}

async function stats(req, res) {
  return sendSuccess(res, await attendanceService.getStats(req.user), 'OK');
}

async function simulate(req, res) {
  const data = await attendanceService.simulateSkips(req.user, matchedData(req));
  return sendSuccess(res, data, 'OK');
}

module.exports = { today, mark, stats, simulate };
