const express = require('express');
const shareController = require('../controllers/shareController');
const authMiddleware = require('../middleware/authMiddleware');
const { publicShareRateLimiter } = require('../middleware/rateLimitMiddleware');

const router = express.Router();

router.get('/shares', authMiddleware, shareController.index);
router.post('/shares', authMiddleware, shareController.store);
router.get('/shares/:id', authMiddleware, shareController.show);
router.patch('/shares/:id', authMiddleware, shareController.update);
router.delete('/shares/:id', authMiddleware, shareController.destroy);
router.post('/shares/:id/revoke', authMiddleware, shareController.revoke);

router.get('/public/shares/:token', publicShareRateLimiter, shareController.publicShow);

module.exports = router;
