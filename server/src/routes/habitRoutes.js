const express = require('express');

const habitController = require('../controllers/habitController');
const requireAuth = require('../middleware/auth');
const validate = require('../middleware/validate');
const rules = require('../validators/habitValidators');

// Mounted at /api/habits. Every route here needs a signed-in user.
const router = express.Router();

router.use(requireAuth);

router.get('/', rules.listRules, validate, habitController.list);
router.post('/', rules.createRules, validate, habitController.create);
router.patch('/:id', rules.updateRules, validate, habitController.update);
router.delete('/:id', rules.idOnlyRules, validate, habitController.remove);
router.post('/:id/logs', rules.logRules, validate, habitController.log);
router.put('/:id/logs/:date', rules.setCountRules, validate, habitController.setLog);

module.exports = router;
