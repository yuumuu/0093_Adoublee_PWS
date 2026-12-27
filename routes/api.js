const express = require('express');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const sourceRoutes = require('./sourceRoutes');
const configRoutes = require('./configRoutes');
const analysisRoutes = require('./analysisRoutes');
const reportRoutes = require('./reportRoutes');
const shareRoutes = require('./shareRoutes');
const adminRoutes = require('./adminRoutes');

const router = express.Router();

router.get('/', (req, res) => {
  res.status(200).json({
    name: 'Adoublee API',
    version: 'v1',
    stack: 'Express.js v5 + PostgreSQL + Sequelize',
    status: 'ok',
    docs: '/api-docs',
    admin: '/admin',
  });
});

router.use('/auth', authRoutes);
router.use('/', userRoutes);
router.use('/sources', sourceRoutes);
router.use('/configs', configRoutes);
router.use('/analyses', analysisRoutes);
router.use('/reports', reportRoutes);
router.use('/', shareRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
