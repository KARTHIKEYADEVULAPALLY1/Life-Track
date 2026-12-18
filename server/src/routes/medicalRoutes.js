const express = require('express');

const medicalController = require('../controllers/medicalController');
const requireAuth = require('../middleware/auth');
const requireAdult = require('../middleware/requireAdult');
const requireProfile = require('../middleware/requireProfile');
const { extractRateLimit } = require('../middleware/rateLimit');
const { uploadOneFile } = require('../middleware/upload');
const validate = require('../middleware/validate');
const rules = require('../validators/medicalValidators');

// Mounted at /api/medical. Order matters: signed in (401), then adult (403),
// then the Medicine profile (404). Extract then counts against the rate limit
// before the file is read into memory.
const router = express.Router();

router.use(requireAuth, requireAdult, requireProfile('medicine'));

router.post('/extract', extractRateLimit, uploadOneFile, medicalController.extract);
router.get('/suggest-times', rules.suggestTimesRules, validate, medicalController.suggestTimes);
router.post('/confirm', rules.confirmRules, validate, medicalController.confirm);

module.exports = router;
