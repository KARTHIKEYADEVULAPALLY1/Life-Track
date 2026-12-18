const express = require('express');

const timetableController = require('../controllers/timetableController');
const requireAuth = require('../middleware/auth');
const requireProfile = require('../middleware/requireProfile');
const validate = require('../middleware/validate');
const rules = require('../validators/timetableValidators');

// Mounted at /api/timetable. Every route here needs a signed-in user with the Student profile.
const router = express.Router();

router.use(requireAuth, requireProfile('student'));

router.get('/', timetableController.list);
router.post('/', rules.createRules, validate, timetableController.create);
router.patch('/:id', rules.updateRules, validate, timetableController.update);
router.delete('/:id', rules.idOnlyRules, validate, timetableController.remove);

module.exports = router;
