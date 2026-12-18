const express = require('express');

const attendanceController = require('../controllers/attendanceController');
const requireAuth = require('../middleware/auth');
const requireProfile = require('../middleware/requireProfile');
const validate = require('../middleware/validate');
const rules = require('../validators/attendanceValidators');

// Mounted at /api/attendance. Every route here needs a signed-in user with the Student profile.
const router = express.Router();

router.use(requireAuth, requireProfile('student'));

router.get('/today', rules.todayRules, validate, attendanceController.today);
router.put('/mark', rules.markRules, validate, attendanceController.mark);
router.get('/stats', attendanceController.stats);
router.get('/simulate', rules.simulateRules, validate, attendanceController.simulate);

module.exports = router;
