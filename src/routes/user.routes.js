const express = require('express');
const userController = require('../controllers/user.controller');
const authenticate = require('../middlewares/auth.middleware');

const router = express.Router();

// Pasang authenticate per-route karena router ini di-mount pada '/' di routes/index.js
// agar tidak ikut memblokir route publik seperti /public/shares/:token.
router.get('/me', authenticate, userController.getMe);
router.patch('/me', authenticate, userController.updateMe);
router.get('/history', authenticate, userController.getHistory);
router.delete('/history/:id', authenticate, userController.deleteHistory);

module.exports = router;
