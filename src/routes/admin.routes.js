const express = require('express');
const adminController = require('../controllers/admin.controller');
const authenticate = require('../middlewares/auth.middleware');
const authorizeRole = require('../middlewares/role.middleware');

const router = express.Router();

// Seluruh endpoint /admin wajib login AND memiliki role 'admin'.
router.use(authenticate, authorizeRole('admin'));

// Users
router.get('/users', adminController.listUsers);
router.post('/users', adminController.createUser);
router.get('/users/:id', adminController.showUser);
router.patch('/users/:id', adminController.updateUser);
router.delete('/users/:id', adminController.deleteUser);
router.post('/users/:id/toggle-active', adminController.toggleUserActive);

// Sources
router.get('/sources', adminController.listSources);
router.get('/sources/:id', adminController.showSource);
router.patch('/sources/:id', adminController.updateSource);
router.delete('/sources/:id', adminController.deleteSource);

// Analyses
router.get('/analyses', adminController.listAnalyses);
router.get('/analyses/:id', adminController.showAnalysis);
router.patch('/analyses/:id', adminController.updateAnalysis);
router.delete('/analyses/:id', adminController.deleteAnalysis);

// Reports
router.get('/reports', adminController.listReports);
router.get('/reports/:id', adminController.showReport);
router.patch('/reports/:id', adminController.updateReport);
router.delete('/reports/:id', adminController.deleteReport);

// Shares
router.get('/shares', adminController.listShares);
router.get('/shares/:id', adminController.showShare);
router.patch('/shares/:id', adminController.updateShare);
router.delete('/shares/:id', adminController.deleteShare);
router.post('/shares/:id/revoke', adminController.revokeShare);

// Audit Logs
router.get('/audit-logs', adminController.listAuditLogs);

module.exports = router;
