const express = require('express');
const shareController = require('../controllers/share.controller');
const authenticate = require('../middlewares/auth.middleware');
const { publicShareRateLimiter } = require('../middlewares/rateLimit.middleware');

const router = express.Router();

// Route manajemen share (butuh login)
router.get('/shares', authenticate, shareController.index);
router.post('/shares', authenticate, shareController.store);
router.get('/shares/:id', authenticate, shareController.show);
router.patch('/shares/:id', authenticate, shareController.update);
router.delete('/shares/:id', authenticate, shareController.destroy);
router.post('/shares/:id/revoke', authenticate, shareController.revoke);

// Route publik untuk membuka laporan menggunakan token (tanpa login, rate limit per IP)
router.get('/public/shares/:token', publicShareRateLimiter, shareController.publicShow);

module.exports = router;
