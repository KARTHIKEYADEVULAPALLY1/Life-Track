const express = require('express');

const dashboardController = require('../controllers/dashboardController');
const requireAuth = require('../middleware/auth');

// Mounted at /api/dashboard. Every route here needs a signed-in user.
const router = express.Router();

router.use(requireAuth);

router.get('/today', dashboardController.today);

module.exports = router;
