const express = require('express');
const { getHealth } = require('../controllers/healthController');

// Everything here is mounted under /api (see app.js).
// Each feature area adds its own router to this file as it is built.
const router = express.Router();

router.get('/health', getHealth);

module.exports = router;
