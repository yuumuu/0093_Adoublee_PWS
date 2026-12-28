const { Op } = require('sequelize');
const { User, Source, Config, Analysis, Report, Share, AuditLog } = require('../models');
const {
  requireString,
  optionalString,
  requireEmail,
  requirePassword,
  requireEnum,
  requireBoolean,
  requirePositiveInt,
  requireArrayOfStrings,
} = require('../utils/validators');
const { parsePagination } = require('../utils/pagination');
const userService = require('../services/userService');
const sourceService = require('../services/sourceService');
const configService = require('../services/configService');
const analysisService = require('../services/analysisService');
const reportService = require('../services/reportService');
const shareService = require('../services/shareService');
const auditService = require('../services/auditService');

// ================= ADMIN: STATS (Dashboard Panel) =================
async function getStats(req, res) {
  const now = new Date();
  const [users, sources, configs, analyses, reports, shares, active_shares, audit_logs] =
    await Promise.all([
      User.count(),
      Source.count(),
      Config.count(),
      Analysis.count(),
      Report.count(),
      Share.count(),
      Share.count({
        where: {
          revoked_at: null,
          expires_at: { [Op.gt]: now },
        },
      }),
      AuditLog.count(),
    ]);

  return res.status(200).json({
    data: {
      users,
      sources,
      configs,
      analyses,
      reports,
      shares,
      active_shares,
      audit_logs,
    },
  });
}

// ================= ADMIN: USERS =================
async function listUsers(req, res) {
  const pagination = parsePagination(req.query);
  const result = await userService.list(req.query, pagination);
  return res.status(200).json(result);
}

async function showUser(req, res) {
  const user = await userService.findOrFail(req.params.id);
  return res.status(200).json({ data: user.toSafeJSON() });
}

async function createUser(req, res) {
  const name = requireString(req.body.name, 'name');
  const email = requireEmail(req.body.email, 'email');
  const password = requirePassword(req.body.password, 'password', 8);
  const role = req.body.role ? requireEnum(req.body.role, 'role', ['admin', 'user']) : 'user';
  const is_active =
    req.body.is_active !== undefined ? requireBoolean(req.body.is_active, 'is_active') : true;

  const user = await userService.create({ name, email, password, role, is_active });

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.user.created',
    targetType: 'User',
    targetId: user.id,
    ip: req.ip,
  });

  return res.status(201).json({ data: user.toSafeJSON() });
}

async function updateUser(req, res) {
  const target = await userService.findOrFail(req.params.id);
  const payload = {};

  if (req.body.name !== undefined) payload.name = optionalString(req.body.name, 'name', { min: 1 });
  if (req.body.email !== undefined) payload.email = requireEmail(req.body.email, 'email');
  if (req.body.password !== undefined) payload.password = requirePassword(req.body.password, 'password', 8);
  if (req.body.role !== undefined) payload.role = requireEnum(req.body.role, 'role', ['admin', 'user']);
  if (req.body.is_active !== undefined) payload.is_active = requireBoolean(req.body.is_active, 'is_active');

  await userService.update(target, payload);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.user.updated',
    targetType: 'User',
    targetId: target.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: target.toSafeJSON() });
}

async function deleteUser(req, res) {
  const target = await userService.findOrFail(req.params.id);
  await userService.remove(req.user, target);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.user.deleted',
    targetType: 'User',
    targetId: target.id,
    ip: req.ip,
  });

  return res.status(204).send();
}

async function toggleUserActive(req, res) {
  const target = await userService.findOrFail(req.params.id);
  await userService.toggleActive(req.user, target);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.user.toggle_active',
    targetType: 'User',
    targetId: target.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: target.toSafeJSON() });
}

// ================= ADMIN: SOURCES =================
async function listSources(req, res) {
  const pagination = parsePagination(req.query);
  const result = await sourceService.list(req.user, req.query, pagination, true);
  return res.status(200).json(result);
}

async function showSource(req, res) {
  const source = await sourceService.findOwnedOrFail(req.user, req.params.id, true);
  return res.status(200).json({ data: source.toSafeJSON() });
}

async function updateSource(req, res) {
  const source = await sourceService.findOwnedOrFail(req.user, req.params.id, true);
  const name = requireString(req.body.name, 'name');
  await sourceService.rename(source, name);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.source.updated',
    targetType: 'Source',
    targetId: source.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: source.toSafeJSON() });
}

async function deleteSource(req, res) {
  const source = await sourceService.findOwnedOrFail(req.user, req.params.id, true);
  await sourceService.remove(source);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.source.deleted',
    targetType: 'Source',
    targetId: source.id,
    ip: req.ip,
  });

  return res.status(204).send();
}

// ================= ADMIN: CONFIGS =================
async function listConfigs(req, res) {
  const pagination = parsePagination(req.query);
  const result = await configService.list(req.user, req.query, pagination, true);
  return res.status(200).json(result);
}

async function showConfig(req, res) {
  const config = await configService.findOwnedOrFail(req.user, req.params.id, true);
  return res.status(200).json({ data: config.toSafeJSON() });
}

async function updateConfig(req, res) {
  const config = await configService.findOwnedOrFail(req.user, req.params.id, true);
  const payload = {};
  if (req.body.name !== undefined) payload.name = optionalString(req.body.name, 'name', { min: 1 });
  if (req.body.key_columns !== undefined) {
    payload.key_columns = requireArrayOfStrings(req.body.key_columns, 'key_columns', { minItems: 1 });
  }
  if (req.body.normalize_case !== undefined) {
    payload.normalize_case = requireBoolean(req.body.normalize_case, 'normalize_case');
  }
  if (req.body.normalize_trim !== undefined) {
    payload.normalize_trim = requireBoolean(req.body.normalize_trim, 'normalize_trim');
  }
  await configService.update(config, payload);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.config.updated',
    targetType: 'Config',
    targetId: config.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: config.toSafeJSON() });
}

async function deleteConfig(req, res) {
  const config = await configService.findOwnedOrFail(req.user, req.params.id, true);
  await configService.remove(config);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.config.deleted',
    targetType: 'Config',
    targetId: config.id,
    ip: req.ip,
  });

  return res.status(204).send();
}

// ================= ADMIN: ANALYSES =================
async function listAnalyses(req, res) {
  const pagination = parsePagination(req.query);
  const result = await analysisService.list(
    req.user,
    { ...req.query, include_hidden: true },
    pagination,
    true
  );
  return res.status(200).json(result);
}

async function showAnalysis(req, res) {
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id, true);
  return res.status(200).json({ data: analysis.toSafeJSON() });
}

async function updateAnalysis(req, res) {
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id, true);
  const payload = {};
  if (req.body.label !== undefined) payload.label = optionalString(req.body.label, 'label', { min: 1 });
  if (req.body.config_id !== undefined) payload.config_id = requirePositiveInt(req.body.config_id, 'config_id');

  const updated = await analysisService.update(req.user, analysis, payload, true);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.analysis.updated',
    targetType: 'Analysis',
    targetId: updated.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: updated.toSafeJSON() });
}

async function deleteAnalysis(req, res) {
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id, true);
  await analysisService.remove(analysis);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.analysis.deleted',
    targetType: 'Analysis',
    targetId: analysis.id,
    ip: req.ip,
  });

  return res.status(204).send();
}

// ================= ADMIN: REPORTS =================
async function listReports(req, res) {
  const pagination = parsePagination(req.query);
  const result = await reportService.list(req.user, req.query, pagination, true);
  return res.status(200).json(result);
}

async function showReport(req, res) {
  const report = await reportService.findOwnedOrFail(req.user, req.params.id, true, true);
  return res.status(200).json({ data: report.toSafeJSON() });
}

async function updateReport(req, res) {
  const report = await reportService.findOwnedOrFail(req.user, req.params.id, true);
  const payload = {};
  if (req.body.title !== undefined) payload.title = optionalString(req.body.title, 'title', { min: 1 });
  if (req.body.notes !== undefined) {
    payload.notes = req.body.notes === null ? null : optionalString(req.body.notes, 'notes', { max: 5000 });
  }
  await reportService.update(report, payload);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.report.updated',
    targetType: 'Report',
    targetId: report.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: report.toSafeJSON() });
}

async function deleteReport(req, res) {
  const report = await reportService.findOwnedOrFail(req.user, req.params.id, true);
  await reportService.remove(report);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.report.deleted',
    targetType: 'Report',
    targetId: report.id,
    ip: req.ip,
  });

  return res.status(204).send();
}

// ================= ADMIN: SHARES =================
async function listShares(req, res) {
  const pagination = parsePagination(req.query);
  const result = await shareService.list(req.user, req.query, pagination, true);
  return res.status(200).json(result);
}

async function showShare(req, res) {
  const share = await shareService.findOwnedOrFail(req.user, req.params.id, true);
  return res.status(200).json({ data: share.toSafeJSON() });
}

async function updateShare(req, res) {
  const share = await shareService.findOwnedOrFail(req.user, req.params.id, true);
  const expires_in_days = requireEnum(Number(req.body.expires_in_days), 'expires_in_days', [1, 7, 30]);
  await shareService.update(share, { expires_in_days });

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.share.updated',
    targetType: 'Share',
    targetId: share.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: share.toSafeJSON() });
}

async function revokeShare(req, res) {
  const share = await shareService.findOwnedOrFail(req.user, req.params.id, true);
  await shareService.revoke(share);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.share.revoked',
    targetType: 'Share',
    targetId: share.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: share.toSafeJSON() });
}

async function deleteShare(req, res) {
  const share = await shareService.findOwnedOrFail(req.user, req.params.id, true);
  await shareService.remove(share);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'admin.share.deleted',
    targetType: 'Share',
    targetId: share.id,
    ip: req.ip,
  });

  return res.status(204).send();
}

// ================= ADMIN: AUDIT LOGS =================
async function listAuditLogs(req, res) {
  const pagination = parsePagination(req.query);
  const result = await auditService.listLogs(req.query, pagination);
  return res.status(200).json(result);
}

module.exports = {
  getStats,
  listUsers,
  showUser,
  createUser,
  updateUser,
  deleteUser,
  toggleUserActive,
  listSources,
  showSource,
  updateSource,
  deleteSource,
  listConfigs,
  showConfig,
  updateConfig,
  deleteConfig,
  listAnalyses,
  showAnalysis,
  updateAnalysis,
  deleteAnalysis,
  listReports,
  showReport,
  updateReport,
  deleteReport,
  listShares,
  showShare,
  updateShare,
  revokeShare,
  deleteShare,
  listAuditLogs,
};
