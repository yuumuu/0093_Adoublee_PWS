const express = require('express');
const reportController = require('../controllers/reportController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/', reportController.index);
router.get('/:id', reportController.show);
router.patch('/:id', reportController.update);
router.delete('/:id', reportController.destroy);
router.get('/:id/groups', reportController.groups);
router.get('/:id/export', reportController.exportReport);

module.exports = router;
