const { matchedData } = require('express-validator');

const medicalService = require('../services/medicalService');
const { sendSuccess } = require('../utils/respond');

async function extract(req, res) {
  try {
    const data = await medicalService.extractMedicines(req.user, req.file);
    return sendSuccess(res, data, 'Please review before saving');
  } finally {
    // Drop the only reference to the file's bytes, on success and on failure alike,
    // so the memory is freed. The file was never written anywhere.
    req.file = undefined;
  }
}

async function suggestTimes(req, res) {
  return sendSuccess(res, medicalService.getSuggestedTimes(req.user, matchedData(req)), 'OK');
}

async function confirm(req, res) {
  const data = await medicalService.confirmMedicines(req.user, matchedData(req));
  return sendSuccess(res, data, medicalService.createdMessage(data.reminders.length), 201);
}

module.exports = { extract, suggestTimes, confirm };
