const { sendSuccess } = require('../utils/respond');

// Lets the host, and the client's "API status" line, check that the server is up.
function getHealth(_req, res) {
  return sendSuccess(res, { status: 'ok' }, 'OK');
}

module.exports = { getHealth };
