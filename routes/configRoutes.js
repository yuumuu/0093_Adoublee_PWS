const express = require('express');
const configController = require('../controllers/configController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/', configController.index);
router.post('/', configController.store);
router.get('/:id', configController.show);
router.patch('/:id', configController.update);
router.delete('/:id', configController.destroy);

module.exports = router;
