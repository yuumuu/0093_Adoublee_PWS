const asyncHandler = require('../utils/asyncHandler');
const { optionalString, requirePositiveInt, requireBoolean } = require('../utils/validators');
const { parsePagination } = require('../utils/pagination');
const analysisService = require('../services/analysis.service');
const auditService = require('../services/audit.service');

const index = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const filters = {
    search: req.query.search,
    status: req.query.status,
    source_id: req.query.source_id,
    from: req.query.from,
    to: req.query.to,
  };

  const result = await analysisService.list(req.user, filters, pagination);
  return res.status(200).json(result);
});

const store = asyncHandler(async (req, res) => {
  const source_id = requirePositiveInt(req.body.source_id, 'source_id');
  const config_id = requirePositiveInt(req.body.config_id, 'config_id');
  const label = optionalString(req.body.label, 'label', { min: 1 });
  const ai_consent =
    req.body.ai_consent !== undefined ? requireBoolean(req.body.ai_consent, 'ai_consent') : false;

  const analysis = await analysisService.createAndProcess(req.user, {
    source_id,
    config_id,
    label,
    ai_consent,
  });

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'analysis.created',
    targetType: 'Analysis',
    targetId: analysis.id,
    ip: req.ip,
  });

  return res.status(201).json({ data: analysis.toSafeJSON() });
});

const show = asyncHandler(async (req, res) => {
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'analysis.viewed',
    targetType: 'Analysis',
    targetId: analysis.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: analysis.toSafeJSON() });
});

const update = asyncHandler(async (req, res) => {
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id);
  const payload = {};

  if (req.body.label !== undefined) {
    payload.label = optionalString(req.body.label, 'label', { min: 1 });
  }
  if (req.body.config_id !== undefined) {
    payload.config_id = requirePositiveInt(req.body.config_id, 'config_id');
  }

  const updated = await analysisService.update(req.user, analysis, payload);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'analysis.updated',
    targetType: 'Analysis',
    targetId: updated.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: updated.toSafeJSON() });
});

const destroy = asyncHandler(async (req, res) => {
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id);
  await analysisService.remove(analysis);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'analysis.deleted',
    targetType: 'Analysis',
    targetId: analysis.id,
    ip: req.ip,
  });

  return res.status(204).send();
});

const retry = asyncHandler(async (req, res) => {
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id);
  const retried = await analysisService.retry(analysis);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'analysis.retried',
    targetType: 'Analysis',
    targetId: retried.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: retried.toSafeJSON() });
});

module.exports = {
  index,
  store,
  show,
  update,
  destroy,
  retry,
};
