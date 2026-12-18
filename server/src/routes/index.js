const express = require('express');
const { getHealth } = require('../controllers/healthController');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const habitRoutes = require('./habitRoutes');
const reminderRoutes = require('./reminderRoutes');

// Everything here is mounted under /api (see app.js).
// Each feature area adds its own router to this file as it is built.
const router = express.Router();

router.get('/health', getHealth);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/habits', habitRoutes);
router.use('/reminders', reminderRoutes);

module.exports = router;
