const express = require('express');

const holidayController = require('../controllers/holidayController');
const requireAuth = require('../middleware/auth');
const requireProfile = require('../middleware/requireProfile');
const validate = require('../middleware/validate');
const rules = require('../validators/holidayValidators');

// Mounted at /api/holidays. Every route here needs a signed-in user with the Student profile.
const router = express.Router();

router.use(requireAuth, requireProfile('student'));

router.get('/', holidayController.list);
router.post('/', rules.createRules, validate, holidayController.create);
router.patch('/:id', rules.updateRules, validate, holidayController.update);
router.delete('/:id', rules.idOnlyRules, validate, holidayController.remove);

module.exports = router;
