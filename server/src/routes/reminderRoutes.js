const express = require('express');

const reminderController = require('../controllers/reminderController');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const rules = require('../validators/reminderValidators');

// Mounted at /api/reminders. Every route here needs a signed-in user.
const router = express.Router();

router.use(requireAuth);

router.get('/', rules.listRules, validate, reminderController.list);
router.post('/', rules.createRules, validate, reminderController.create);
// Must come before '/:id', or "occurrences" would be read as an id.
router.get('/occurrences', rules.occurrenceRules, validate, reminderController.occurrences);
router.get('/:id', rules.idOnlyRules, validate, reminderController.get);
router.patch('/:id', rules.updateRules, validate, reminderController.update);
router.delete('/:id', rules.idOnlyRules, validate, reminderController.remove);
router.put('/:id/events', rules.eventRules, validate, reminderController.setEvent);
router.get('/:id/ics', rules.idOnlyRules, validate, reminderController.downloadIcs);

module.exports = router;
