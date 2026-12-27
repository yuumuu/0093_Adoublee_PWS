const express = require('express');
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// Pasang authMiddleware per-route karena router ini di-mount pada '/' di routes/api.js
// agar tidak ikut memblokir route publik seperti /public/shares/:token.
router.get('/me', authMiddleware, userController.getMe);
router.patch('/me', authMiddleware, userController.updateMe);
router.get('/history', authMiddleware, userController.getHistory);
router.delete('/history/:id', authMiddleware, userController.deleteHistory);

module.exports = router;
