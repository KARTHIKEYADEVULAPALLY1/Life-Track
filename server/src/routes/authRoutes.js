const express = require('express');

const authController = require('../controllers/authController');
const requireAuth = require('../middleware/auth');
const { loginRateLimit } = require('../middleware/rateLimit');
const validate = require('../middleware/validate');
const { registerRules, loginRules } = require('../validators/authValidators');

// Mounted at /api/auth.
const router = express.Router();

router.post('/register', registerRules, validate, authController.register);
router.post('/login', loginRateLimit, loginRules, validate, authController.login);
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.getMe);

module.exports = router;
