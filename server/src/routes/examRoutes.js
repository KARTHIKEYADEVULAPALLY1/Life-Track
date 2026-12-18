const express = require('express');

const examController = require('../controllers/examController');
const requireAuth = require('../middleware/auth');
const requireProfile = require('../middleware/requireProfile');
const validate = require('../middleware/validate');
const rules = require('../validators/examValidators');

// Mounted at /api/exams. Every route here needs a signed-in user with the Student profile.
const router = express.Router();

router.use(requireAuth, requireProfile('student'));

router.get('/', rules.listRules, validate, examController.list);
router.post('/', rules.createRules, validate, examController.create);
router.patch('/:id', rules.updateRules, validate, examController.update);
router.delete('/:id', rules.idOnlyRules, validate, examController.remove);

module.exports = router;
