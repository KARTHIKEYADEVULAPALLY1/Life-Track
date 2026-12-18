const express = require('express');

const subjectController = require('../controllers/subjectController');
const requireAuth = require('../middleware/auth');
const requireProfile = require('../middleware/requireProfile');
const validate = require('../middleware/validate');
const rules = require('../validators/subjectValidators');

// Mounted at /api/subjects. Every route here needs a signed-in user with the Student profile.
const router = express.Router();

router.use(requireAuth, requireProfile('student'));

router.get('/', subjectController.list);
router.post('/', rules.createRules, validate, subjectController.create);
router.patch('/:id', rules.updateRules, validate, subjectController.update);
router.delete('/:id', rules.idOnlyRules, validate, subjectController.remove);

module.exports = router;
