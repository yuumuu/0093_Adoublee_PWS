const asyncHandler = require('../utils/asyncHandler');
const {
  requireString,
  optionalString,
  requireEmail,
  requirePassword,
  requireEnum,
  requireBoolean,
  requirePositiveInt,
} = require('../utils/validators');
const { parsePagination } = require('../utils/pagination');
const userService = require('../services/user.service');
const sourceService = require('../services/source.service');
const analysisService = require('../services/analysis.service');
const reportService = require('../services/report.service');
const shareService = require('../services/share.service');
const auditService = require('../services/audit.service');

// ================= ADMIN: USERS =================
const listUsers = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const result = await userService.list(req.query, pagination);
  return res.status(200).json(result);
});

const showUser = asyncHandler(async (req, res) => {
  const user = await userService.findOrFail(req.params.id);
  return res.status(200).json({ data: user.toSafeJSON() });
});

const createUser = asyncHandler(async (req, res) => {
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
});

const updateUser = asyncHandler(async (req, res) => {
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
});

const deleteUser = asyncHandler(async (req, res) => {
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
});

const toggleUserActive = asyncHandler(async (req, res) => {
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
});

// ================= ADMIN: SOURCES =================
const listSources = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const result = await sourceService.list(req.user, req.query, pagination, true);
  return res.status(200).json(result);
});

const showSource = asyncHandler(async (req, res) => {
  const source = await sourceService.findOwnedOrFail(req.user, req.params.id, true);
  return res.status(200).json({ data: source.toSafeJSON() });
});

const updateSource = asyncHandler(async (req, res) => {
  const source = await sourceService.findOwnedOrFail(req.user, req.params.id, true);
  const name = requireString(req.body.name, 'name');
  await sourceService.rename(source, name);
  return res.status(200).json({ data: source.toSafeJSON() });
});

const deleteSource = asyncHandler(async (req, res) => {
  const source = await sourceService.findOwnedOrFail(req.user, req.params.id, true);
  await sourceService.remove(source);
  return res.status(204).send();
});

// ================= ADMIN: ANALYSES =================
const listAnalyses = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const result = await analysisService.list(req.user, req.query, pagination, true);
  return res.status(200).json(result);
});

const showAnalysis = asyncHandler(async (req, res) => {
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id, true);
  return res.status(200).json({ data: analysis.toSafeJSON() });
});

const updateAnalysis = asyncHandler(async (req, res) => {
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id, true);
  const payload = {};
  if (req.body.label !== undefined) payload.label = optionalString(req.body.label, 'label', { min: 1 });
  if (req.body.config_id !== undefined) payload.config_id = requirePositiveInt(req.body.config_id, 'config_id');

  const updated = await analysisService.update(req.user, analysis, payload, true);
  return res.status(200).json({ data: updated.toSafeJSON() });
});

const deleteAnalysis = asyncHandler(async (req, res) => {
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id, true);
  await analysisService.remove(analysis);
  return res.status(204).send();
});

// ================= ADMIN: REPORTS =================
const listReports = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const result = await reportService.list(req.user, req.query, pagination, true);
  return res.status(200).json(result);
});

const showReport = asyncHandler(async (req, res) => {
  const report = await reportService.findOwnedOrFail(req.user, req.params.id, true, true);
  return res.status(200).json({ data: report.toSafeJSON() });
});

const updateReport = asyncHandler(async (req, res) => {
  const report = await reportService.findOwnedOrFail(req.user, req.params.id, true);
  const payload = {};
  if (req.body.title !== undefined) payload.title = optionalString(req.body.title, 'title', { min: 1 });
  if (req.body.notes !== undefined) {
    payload.notes = req.body.notes === null ? null : optionalString(req.body.notes, 'notes', { max: 5000 });
  }
  await reportService.update(report, payload);
  return res.status(200).json({ data: report.toSafeJSON() });
});

const deleteReport = asyncHandler(async (req, res) => {
  const report = await reportService.findOwnedOrFail(req.user, req.params.id, true);
  await reportService.remove(report);
  return res.status(204).send();
});

// ================= ADMIN: SHARES =================
const listShares = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const result = await shareService.list(req.user, req.query, pagination, true);
  return res.status(200).json(result);
});

const showShare = asyncHandler(async (req, res) => {
  const share = await shareService.findOwnedOrFail(req.user, req.params.id, true);
  return res.status(200).json({ data: share.toSafeJSON() });
});

const updateShare = asyncHandler(async (req, res) => {
  const share = await shareService.findOwnedOrFail(req.user, req.params.id, true);
  const expires_in_days = requireEnum(Number(req.body.expires_in_days), 'expires_in_days', [1, 7, 30]);
  await shareService.update(share, { expires_in_days });
  return res.status(200).json({ data: share.toSafeJSON() });
});

const revokeShare = asyncHandler(async (req, res) => {
  const share = await shareService.findOwnedOrFail(req.user, req.params.id, true);
  await shareService.revoke(share);
  return res.status(200).json({ data: share.toSafeJSON() });
});

const deleteShare = asyncHandler(async (req, res) => {
  const share = await shareService.findOwnedOrFail(req.user, req.params.id, true);
  await shareService.remove(share);
  return res.status(204).send();
});

// ================= ADMIN: AUDIT LOGS =================
const listAuditLogs = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const result = await auditService.listLogs(req.query, pagination);
  return res.status(200).json(result);
});

module.exports = {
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
