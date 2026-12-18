const dashboardService = require('../services/dashboardService');
const { sendSuccess } = require('../utils/respond');

// req.user is the signed-in user, loaded by requireAuth.
async function today(req, res) {
  const data = await dashboardService.getToday(req.user);
  return sendSuccess(res, data, 'OK');
}

module.exports = { today };
