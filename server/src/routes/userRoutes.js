const express = require('express');

const userController = require('../controllers/userController');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { onboardingRules, settingsRules } = require('../validators/userValidators');

// Mounted at /api/users. Every route here needs a signed-in user.
const router = express.Router();

router.use(requireAuth);

router.put('/me/onboarding', onboardingRules, validate, userController.completeOnboarding);
router.patch('/me', settingsRules, validate, userController.updateSettings);

module.exports = router;
