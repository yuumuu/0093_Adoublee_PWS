const express = require('express');
const analysisController = require('../controllers/analysisController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/', analysisController.index);
router.post('/', analysisController.store);
router.get('/:id', analysisController.show);
router.patch('/:id', analysisController.update);
router.delete('/:id', analysisController.destroy);
router.post('/:id/retry', analysisController.retry);

module.exports = router;
