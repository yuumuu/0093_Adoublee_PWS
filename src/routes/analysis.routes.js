const express = require('express');
const analysisController = require('../controllers/analysis.controller');
const authenticate = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(authenticate);

router.get('/', analysisController.index);
router.post('/', analysisController.store);
router.get('/:id', analysisController.show);
router.patch('/:id', analysisController.update);
router.delete('/:id', analysisController.destroy);
router.post('/:id/retry', analysisController.retry);

module.exports = router;
