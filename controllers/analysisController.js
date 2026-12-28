const { optionalString, requirePositiveInt, requireBoolean } = require('../utils/validators');
const { parsePagination } = require('../utils/pagination');
const analysisService = require('../services/analysisService');
const auditService = require('../services/auditService');

async function index(req, res) {
  const isAdmin = req.user.role === 'admin';
  const pagination = parsePagination(req.query);
  const filters = {
    search: req.query.search,
    status: req.query.status,
    source_id: req.query.source_id,
    from: req.query.from,
    to: req.query.to,
    user_id: req.query.user_id,
    include_hidden: isAdmin,
  };

  const result = await analysisService.list(req.user, filters, pagination, isAdmin);
  return res.status(200).json(result);
}

async function store(req, res) {
  const isAdmin = req.user.role === 'admin';
  const source_id = requirePositiveInt(req.body.source_id, 'source_id');
  const config_id = requirePositiveInt(req.body.config_id, 'config_id');
  const label = optionalString(req.body.label, 'label', { min: 1 });
  const ai_consent =
    req.body.ai_consent !== undefined ? requireBoolean(req.body.ai_consent, 'ai_consent') : false;

  const analysis = await analysisService.createAndProcess(
    req.user,
    {
      source_id,
      config_id,
      label,
      ai_consent,
    },
    isAdmin
  );

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'analysis.created',
    targetType: 'Analysis',
    targetId: analysis.id,
    ip: req.ip,
  });

  return res.status(201).json({ data: analysis.toSafeJSON() });
}

async function show(req, res) {
  const isAdmin = req.user.role === 'admin';
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id, isAdmin);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'analysis.viewed',
    targetType: 'Analysis',
    targetId: analysis.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: analysis.toSafeJSON() });
}

async function update(req, res) {
  const isAdmin = req.user.role === 'admin';
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id, isAdmin);
  const payload = {};

  if (req.body.label !== undefined) {
    payload.label = optionalString(req.body.label, 'label', { min: 1 });
  }
  if (req.body.config_id !== undefined) {
    payload.config_id = requirePositiveInt(req.body.config_id, 'config_id');
  }

  const updated = await analysisService.update(req.user, analysis, payload, isAdmin);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'analysis.updated',
    targetType: 'Analysis',
    targetId: updated.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: updated.toSafeJSON() });
}

async function destroy(req, res) {
  const isAdmin = req.user.role === 'admin';
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id, isAdmin);
  await analysisService.remove(analysis);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'analysis.deleted',
    targetType: 'Analysis',
    targetId: analysis.id,
    ip: req.ip,
  });

  return res.status(204).send();
}

async function retry(req, res) {
  const isAdmin = req.user.role === 'admin';
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id, isAdmin);
  const retried = await analysisService.retry(analysis);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'analysis.retried',
    targetType: 'Analysis',
    targetId: retried.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: retried.toSafeJSON() });
}

module.exports = {
  index,
  store,
  show,
  update,
  destroy,
  retry,
};
