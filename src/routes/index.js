const express = require('express');
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const sourceRoutes = require('./source.routes');
const configRoutes = require('./config.routes');
const analysisRoutes = require('./analysis.routes');
const reportRoutes = require('./report.routes');
const shareRoutes = require('./share.routes');
const adminRoutes = require('./admin.routes');

const router = express.Router();

// Endpoint informasi / health check API v1
router.get('/', (req, res) => {
  res.status(200).json({
    name: 'Adoublee API',
    version: 'v1',
    stack: 'Express.js + PostgreSQL + Sequelize',
    status: 'ok',
    docs: '/api-docs',
  });
});

router.use('/auth', authRoutes);
router.use('/', userRoutes); // /me, /history
router.use('/sources', sourceRoutes);
router.use('/configs', configRoutes);
router.use('/analyses', analysisRoutes);
router.use('/reports', reportRoutes);
router.use('/', shareRoutes); // /shares, /public/shares/:token
router.use('/admin', adminRoutes);

module.exports = router;
