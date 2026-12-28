// Pastikan environment test diset SEBELUM mengimpor app/database.
process.env.NODE_ENV = 'test';
process.env.DB_DIALECT = 'sqlite';
process.env.SQLITE_STORAGE = ':memory:';
process.env.AI_PROVIDER = 'fake';
process.env.JWT_SECRET = 'test-secret-key-minimal-32-karakter-aman';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const path = require('path');
const bcrypt = require('bcryptjs');
const ExcelJS = require('exceljs');
const request = require('supertest');

const app = require('../server');
const { sequelize, User } = require('../models');

let adminToken;
let userAToken;
let userARefreshToken;
let userBToken;
let userAId;
let sourceCsvId;
let configId;
let analysisId;
let reportId;
let shareId;
let sharePlainToken;

test.before(async () => {
  await sequelize.sync({ force: true });

  const adminPasswordHash = await bcrypt.hash('admin1234', 10);
  await User.create({
    name: 'Admin Test',
    email: 'admin@adoublee.test',
    password: adminPasswordHash,
    role: 'admin',
    is_active: true,
  });
});

test.after(async () => {
  await sequelize.close();
  await fs.rm(path.resolve(process.cwd(), 'uploads'), { recursive: true, force: true });
});

test('Landing page, Admin Panel, Health check, OpenAPI JSON, dan Swagger UI dapat diakses', async () => {
  const homeHtml = await request(app).get('/').set('Accept', 'text/html');
  assert.equal(homeHtml.status, 200);
  assert.match(homeHtml.text, /Adoublee/i);

  const landingJs = await request(app).get('/landing.js');
  assert.equal(landingJs.status, 200);

  const swaggerAutoAuthJs = await request(app).get('/swagger-auto-auth.js');
  assert.equal(swaggerAutoAuthJs.status, 200);

  const adminHtml = await request(app).get('/admin');
  assert.equal(adminHtml.status, 200);
  assert.match(adminHtml.text, /Konsol Admin/i);

  const adminJs = await request(app).get('/admin/admin.js');
  assert.equal(adminJs.status, 200);

  const adminCss = await request(app).get('/admin/style.css');
  assert.equal(adminCss.status, 200);

  const health = await request(app).get('/api/v1');
  assert.equal(health.status, 200);
  assert.equal(health.body.status, 'ok');

  const spec = await request(app).get('/api-docs.json');
  assert.equal(spec.status, 200);
  assert.equal(spec.body.openapi, '3.0.3');
  assert.ok(spec.body.paths['/admin/stats']);
  assert.ok(spec.body.paths['/admin/configs']);
  assert.equal(spec.body.servers.length, 1);
  assert.equal(spec.body.servers[0].url, '/api/v1');

  const ui = await request(app).get('/api-docs/');
  assert.equal(ui.status, 200);
  assert.match(ui.text, /swagger/i);
  assert.match(ui.text, /swagger-auto-auth\.js/);
});

test('Auth: register, login gagal (401), login sukses, refresh token rotation, dan logout', async () => {
  const regA = await request(app).post('/api/v1/auth/register').send({
    name: 'User A',
    email: 'usera@example.com',
    password: 'password123',
    password_confirmation: 'password123',
  });
  assert.equal(regA.status, 201);
  assert.ok(regA.body.access_token);
  assert.ok(regA.body.refresh_token);
  userAToken = regA.body.access_token;
  userARefreshToken = regA.body.refresh_token;
  userAId = regA.body.user.id;

  const regB = await request(app).post('/api/v1/auth/register').send({
    name: 'User B',
    email: 'userb@example.com',
    password: 'password123',
  });
  assert.equal(regB.status, 201);
  userBToken = regB.body.access_token;

  const badLogin = await request(app).post('/api/v1/auth/login').send({
    email: 'usera@example.com',
    password: 'salah-password',
  });
  assert.equal(badLogin.status, 401);
  assert.match(badLogin.headers['content-type'], /problem\+json/);

  const adminLogin = await request(app).post('/api/v1/auth/login').send({
    email: 'admin@adoublee.test',
    password: 'admin1234',
  });
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.body.access_token;

  const refreshed = await request(app).post('/api/v1/auth/refresh').send({
    refresh_token: userARefreshToken,
  });
  assert.equal(refreshed.status, 200);
  assert.ok(refreshed.body.access_token);
  assert.notEqual(refreshed.body.refresh_token, userARefreshToken);

  const reused = await request(app).post('/api/v1/auth/refresh').send({
    refresh_token: userARefreshToken,
  });
  assert.equal(reused.status, 401);

  userAToken = refreshed.body.access_token;
});

test('Profile /me dapat dibaca, diperbarui, dan toleran format header Bearer', async () => {
  const getRes = await request(app).get('/api/v1/me').set('Authorization', `Bearer ${userAToken}`);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.data.email, 'usera@example.com');

  // Toleran terhadap double Bearer dan tanda kutip dari copy-paste manual
  const doubleBearer = await request(app)
    .get('/api/v1/me')
    .set('Authorization', `Bearer Bearer "${userAToken}"`);
  assert.equal(doubleBearer.status, 200);
  assert.equal(doubleBearer.body.data.email, 'usera@example.com');

  const patchRes = await request(app)
    .patch('/api/v1/me')
    .set('Authorization', `Bearer ${userAToken}`)
    .send({ name: 'User A Updated' });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.body.data.name, 'User A Updated');
});

test('Sources CRUDS: upload CSV, upload XLSX, tolak ekstensi invalid, search, rename, isolasi user', async () => {
  const csvContent = 'id,email,nama\n1,Budi@mail.com,Budi\n2, budi@mail.com ,Budi 2\n3,ani@mail.com,Ani\n';

  const uploadCsv = await request(app)
    .post('/api/v1/sources')
    .set('Authorization', `Bearer ${userAToken}`)
    .attach('file', Buffer.from(csvContent), 'pelanggan.csv');

  assert.equal(uploadCsv.status, 201);
  assert.deepEqual(uploadCsv.body.data.columns, ['id', 'email', 'nama']);
  assert.equal(uploadCsv.body.data.row_count, 3);
  sourceCsvId = uploadCsv.body.data.id;

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Data');
  sheet.addRow(['id', 'email']);
  sheet.addRow([1, 'test@mail.com']);
  const xlsxBuffer = await workbook.xlsx.writeBuffer();

  const uploadXlsx = await request(app)
    .post('/api/v1/sources')
    .set('Authorization', `Bearer ${userAToken}`)
    .attach('file', Buffer.from(xlsxBuffer), 'contoh.xlsx');

  assert.equal(uploadXlsx.status, 201);
  assert.equal(uploadXlsx.body.data.row_count, 1);

  const invalidUpload = await request(app)
    .post('/api/v1/sources')
    .set('Authorization', `Bearer ${userAToken}`)
    .attach('file', Buffer.from('hello'), 'catatan.txt');
  assert.equal(invalidUpload.status, 422);

  const searchRes = await request(app)
    .get('/api/v1/sources?search=pelanggan')
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.body.data.length, 1);

  const renameRes = await request(app)
    .patch(`/api/v1/sources/${sourceCsvId}`)
    .set('Authorization', `Bearer ${userAToken}`)
    .send({ name: 'Pelanggan Utama' });
  assert.equal(renameRes.status, 200);
  assert.equal(renameRes.body.data.name, 'Pelanggan Utama');

  const crossAccess = await request(app)
    .get(`/api/v1/sources/${sourceCsvId}`)
    .set('Authorization', `Bearer ${userBToken}`);
  assert.equal(crossAccess.status, 404);
});

test('Configs CRUDS: create, list search, update', async () => {
  const createRes = await request(app)
    .post('/api/v1/configs')
    .set('Authorization', `Bearer ${userAToken}`)
    .send({
      name: 'Cek Email Pelanggan',
      key_columns: ['email'],
      normalize_case: true,
      normalize_trim: true,
    });
  assert.equal(createRes.status, 201);
  configId = createRes.body.data.id;

  const listRes = await request(app)
    .get('/api/v1/configs?search=email')
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(listRes.status, 200);
  assert.equal(listRes.body.data.length, 1);

  const patchRes = await request(app)
    .patch(`/api/v1/configs/${configId}`)
    .set('Authorization', `Bearer ${userAToken}`)
    .send({ name: 'Cek Email Utama' });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.body.data.name, 'Cek Email Utama');
});

test('Analyses & Reports CRUDS: deteksi duplikat akurat, groups, export CSV, history', async () => {
  const createAnalysis = await request(app)
    .post('/api/v1/analyses')
    .set('Authorization', `Bearer ${userAToken}`)
    .send({
      source_id: sourceCsvId,
      config_id: configId,
      label: 'Analisis Pelanggan Q4',
      ai_consent: true,
    });

  assert.equal(createAnalysis.status, 201);
  assert.equal(createAnalysis.body.data.status, 'done');
  assert.ok(createAnalysis.body.data.report_id);
  analysisId = createAnalysis.body.data.id;
  reportId = createAnalysis.body.data.report_id;

  const reportRes = await request(app)
    .get(`/api/v1/reports/${reportId}`)
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(reportRes.status, 200);
  assert.equal(reportRes.body.data.duplicate_group_count, 1);
  assert.equal(reportRes.body.data.affected_row_count, 2);
  assert.equal(reportRes.body.data.ai_model, 'fake-ai-model');

  const groupsRes = await request(app)
    .get(`/api/v1/reports/${reportId}/groups`)
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(groupsRes.status, 200);
  assert.equal(groupsRes.body.data.length, 1);
  assert.deepEqual(groupsRes.body.data[0].row_numbers, [1, 2]);

  const exportRes = await request(app)
    .get(`/api/v1/reports/${reportId}/export?format=csv`)
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(exportRes.status, 200);
  assert.match(exportRes.headers['content-type'], /text\/csv/);
  assert.match(exportRes.text, /key_value,row_count,row_numbers/);

  const histRes = await request(app)
    .get('/api/v1/history')
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(histRes.status, 200);
  assert.equal(histRes.body.data.length, 1);

  const hideRes = await request(app)
    .delete(`/api/v1/history/${analysisId}`)
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(hideRes.status, 204);

  const histAfter = await request(app)
    .get('/api/v1/history')
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(histAfter.status, 200);
  assert.equal(histAfter.body.data.length, 0);
});

test('Shares & Public Share: buat token, akses publik 200, revoke lalu akses jadi 404', async () => {
  const createShare = await request(app)
    .post('/api/v1/shares')
    .set('Authorization', `Bearer ${userAToken}`)
    .send({ report_id: reportId, expires_in_days: 7 });

  assert.equal(createShare.status, 201);
  assert.ok(createShare.body.token);
  shareId = createShare.body.share.id;
  sharePlainToken = createShare.body.token;

  const pubOk = await request(app).get(`/api/v1/public/shares/${sharePlainToken}`);
  assert.equal(pubOk.status, 200);
  assert.equal(pubOk.body.data.duplicate_group_count, 1);

  const revokeRes = await request(app)
    .post(`/api/v1/shares/${shareId}/revoke`)
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(revokeRes.status, 200);
  assert.equal(revokeRes.body.data.is_active, false);

  const pubAfterRevoke = await request(app).get(`/api/v1/public/shares/${sharePlainToken}`);
  assert.equal(pubAfterRevoke.status, 404);
});

test('Admin RBAC, stats, dan owner email pada monitoring resources', async () => {
  const forbidden = await request(app)
    .get('/api/v1/admin/users')
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(forbidden.status, 403);

  const forbiddenStats = await request(app)
    .get('/api/v1/admin/stats')
    .set('Authorization', `Bearer ${userAToken}`);
  assert.equal(forbiddenStats.status, 403);

  const statsRes = await request(app)
    .get('/api/v1/admin/stats')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(statsRes.status, 200);
  assert.equal(typeof statsRes.body.data.users, 'number');
  assert.equal(typeof statsRes.body.data.sources, 'number');
  assert.equal(typeof statsRes.body.data.analyses, 'number');
  assert.equal(typeof statsRes.body.data.reports, 'number');
  assert.equal(typeof statsRes.body.data.shares, 'number');
  assert.equal(typeof statsRes.body.data.active_shares, 'number');
  assert.equal(typeof statsRes.body.data.audit_logs, 'number');

  const adminSources = await request(app)
    .get('/api/v1/admin/sources')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminSources.status, 200);
  assert.ok(adminSources.body.data.length > 0);
  assert.equal(adminSources.body.data[0].user.email, 'usera@example.com');

  const adminUsers = await request(app)
    .get('/api/v1/admin/users?search=usera')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminUsers.status, 200);
  assert.equal(adminUsers.body.data.length, 1);

  const toggleRes = await request(app)
    .post(`/api/v1/admin/users/${userAId}/toggle-active`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(toggleRes.status, 200);
  assert.equal(toggleRes.body.data.is_active, false);

  const adminMe = await request(app).get('/api/v1/me').set('Authorization', `Bearer ${adminToken}`);
  const selfToggle = await request(app)
    .post(`/api/v1/admin/users/${adminMe.body.data.id}/toggle-active`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(selfToggle.status, 409);

  const logs = await request(app)
    .get('/api/v1/admin/audit-logs')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(logs.status, 200);
  assert.ok(logs.body.data.length > 0);
});

test('Admin memiliki akses penuh lintas user di endpoint utama & /admin/configs tanpa merusak isolasi user', async () => {
  const adminSources = await request(app)
    .get('/api/v1/sources')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminSources.status, 200);
  assert.ok(adminSources.body.data.some((s) => s.id === sourceCsvId));
  assert.equal(adminSources.body.data.find((s) => s.id === sourceCsvId).user.email, 'usera@example.com');

  const adminConfigs = await request(app)
    .get('/api/v1/configs')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminConfigs.status, 200);
  assert.ok(adminConfigs.body.data.some((c) => c.id === configId));

  const adminCfgRoute = await request(app)
    .get('/api/v1/admin/configs')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminCfgRoute.status, 200);
  assert.ok(adminCfgRoute.body.data.some((c) => c.id === configId));

  const adminAnalysisDetail = await request(app)
    .get(`/api/v1/analyses/${analysisId}`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminAnalysisDetail.status, 200);
  assert.equal(adminAnalysisDetail.body.data.id, analysisId);

  const adminReports = await request(app)
    .get('/api/v1/reports')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminReports.status, 200);
  assert.ok(adminReports.body.data.some((r) => r.id === reportId));

  const adminGroups = await request(app)
    .get(`/api/v1/reports/${reportId}/groups`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminGroups.status, 200);
  assert.equal(adminGroups.body.data.length, 1);

  const adminExport = await request(app)
    .get(`/api/v1/reports/${reportId}/export?format=csv`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminExport.status, 200);
  assert.match(adminExport.headers['content-type'], /text\/csv/);

  const adminShares = await request(app)
    .get('/api/v1/shares')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminShares.status, 200);
  assert.ok(adminShares.body.data.some((s) => s.id === shareId));

  const userBForbiddenAdminCfg = await request(app)
    .get('/api/v1/admin/configs')
    .set('Authorization', `Bearer ${userBToken}`);
  assert.equal(userBForbiddenAdminCfg.status, 403);

  const userBCrossConfig = await request(app)
    .get(`/api/v1/configs/${configId}`)
    .set('Authorization', `Bearer ${userBToken}`);
  assert.equal(userBCrossConfig.status, 404);

  const userBCrossReport = await request(app)
    .get(`/api/v1/reports/${reportId}`)
    .set('Authorization', `Bearer ${userBToken}`);
  assert.equal(userBCrossReport.status, 404);

  // Analisis yang sudah di-hide user dari /history tetap terlihat bagi Admin.
  const adminAnalysesList = await request(app)
    .get('/api/v1/admin/analyses')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminAnalysesList.status, 200);
  assert.ok(adminAnalysesList.body.data.some((a) => a.id === analysisId));

  const adminMainAnalyses = await request(app)
    .get('/api/v1/analyses')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminMainAnalyses.status, 200);
  assert.ok(adminMainAnalyses.body.data.some((a) => a.id === analysisId));

  // Aksi mutasi resource oleh Admin tercatat ke audit_logs.
  const adminRenameSource = await request(app)
    .patch(`/api/v1/admin/sources/${sourceCsvId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Pelanggan Utama (Admin)' });
  assert.equal(adminRenameSource.status, 200);

  const adminRevokeShare = await request(app)
    .post(`/api/v1/admin/shares/${shareId}/revoke`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminRevokeShare.status, 200);

  const sourceUpdatedLogs = await request(app)
    .get('/api/v1/admin/audit-logs?action=admin.source.updated')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(sourceUpdatedLogs.status, 200);
  assert.ok(sourceUpdatedLogs.body.data.length >= 1);

  const shareRevokedLogs = await request(app)
    .get('/api/v1/admin/audit-logs?action=admin.share.revoked')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(shareRevokedLogs.status, 200);
  assert.ok(shareRevokedLogs.body.data.length >= 1);
});

test('Logout mencabut access token yang sedang dipakai', async () => {
  const logoutRes = await request(app)
    .post('/api/v1/auth/logout')
    .set('Authorization', `Bearer ${userBToken}`);
  assert.equal(logoutRes.status, 204);

  const afterLogout = await request(app)
    .get('/api/v1/me')
    .set('Authorization', `Bearer ${userBToken}`);
  assert.equal(afterLogout.status, 401);
});
