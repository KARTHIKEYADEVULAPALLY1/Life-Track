const express = require('express');
const { getHealth } = require('../controllers/healthController');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const habitRoutes = require('./habitRoutes');
const reminderRoutes = require('./reminderRoutes');
const subjectRoutes = require('./subjectRoutes');
const timetableRoutes = require('./timetableRoutes');
const holidayRoutes = require('./holidayRoutes');
const attendanceRoutes = require('./attendanceRoutes');
const examRoutes = require('./examRoutes');
const medicalRoutes = require('./medicalRoutes');
const dashboardRoutes = require('./dashboardRoutes');

// Everything here is mounted under /api (see app.js).
// Each feature area adds its own router to this file as it is built.
const router = express.Router();

router.get('/health', getHealth);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/habits', habitRoutes);
router.use('/reminders', reminderRoutes);
router.use('/subjects', subjectRoutes);
router.use('/timetable', timetableRoutes);
router.use('/holidays', holidayRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/exams', examRoutes);
router.use('/medical', medicalRoutes);
router.use('/dashboard', dashboardRoutes);

module.exports = router;
