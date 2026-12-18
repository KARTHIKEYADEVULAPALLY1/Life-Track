const { matchedData } = require('express-validator');

const reminderService = require('../services/reminderService');
const { sendSuccess } = require('../utils/respond');

// req.user is the signed-in user, loaded by requireAuth. The reminder id comes from
// the path and is always checked against that user in the service.
// matchedData returns only the fields that passed validation.

const EVENT_MESSAGES = {
  done: 'Marked as done',
  skipped: 'Marked as skipped',
  pending: 'Marked as pending',
};

async function list(req, res) {
  const data = await reminderService.listReminders(req.user, matchedData(req));
  return sendSuccess(res, data, 'OK');
}

async function create(req, res) {
  const data = await reminderService.createReminder(req.user, matchedData(req));
  return sendSuccess(res, data, 'Reminder created', 201);
}

async function occurrences(req, res) {
  const data = await reminderService.listOccurrences(req.user, matchedData(req));
  return sendSuccess(res, data, 'OK');
}

async function get(req, res) {
  const data = await reminderService.getReminder(req.user, req.params.id);
  return sendSuccess(res, data, 'OK');
}

async function update(req, res) {
  const { id, ...changes } = matchedData(req);
  const data = await reminderService.updateReminder(req.user, id, changes);
  return sendSuccess(res, data, 'Reminder updated');
}

async function remove(req, res) {
  await reminderService.deleteReminder(req.user, req.params.id);
  return sendSuccess(res, null, 'Reminder deleted');
}

async function setEvent(req, res) {
  const { id, scheduledAt, status } = matchedData(req);
  const data = await reminderService.setEvent(req.user, id, { scheduledAt, status });
  return sendSuccess(res, data, EVENT_MESSAGES[status]);
}

// The one response that is a file, not JSON.
async function downloadIcs(req, res) {
  const { fileName, content } = await reminderService.getIcs(req.user, req.params.id);
  res.type('text/calendar');
  // The name is a safe slug (letters, digits, dashes), so it needs no escaping.
  res.set('Content-Disposition', `attachment; filename="${fileName}"`);
  return res.send(content);
}

module.exports = { list, create, occurrences, get, update, remove, setEvent, downloadIcs };
