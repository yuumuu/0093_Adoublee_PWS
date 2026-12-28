const { requireString } = require('../utils/validators');
const { parsePagination } = require('../utils/pagination');
const analysisService = require('../services/analysisService');
const auditService = require('../services/auditService');

async function getMe(req, res) {
  return res.status(200).json({ data: req.user.toSafeJSON() });
}

async function updateMe(req, res) {
  const name = requireString(req.body.name, 'name');
  await req.user.update({ name });
  return res.status(200).json({ data: req.user.toSafeJSON() });
}

async function getHistory(req, res) {
  const isAdmin = req.user.role === 'admin';
  const pagination = parsePagination(req.query);
  const filters = {
    search: req.query.search,
    source_id: req.query.source_id,
    from: req.query.from,
    to: req.query.to,
    user_id: req.query.user_id,
  };

  const result = await analysisService.list(req.user, filters, pagination, isAdmin);
  await auditService.writeLog({
    actorId: req.user.id,
    action: 'history.viewed',
    targetType: 'History',
    targetId: 0,
    ip: req.ip,
  });

  return res.status(200).json(result);
}

async function deleteHistory(req, res) {
  const isAdmin = req.user.role === 'admin';
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id, isAdmin);
  await analysisService.hideFromHistory(analysis);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'history.deleted',
    targetType: 'Analysis',
    targetId: analysis.id,
    ip: req.ip,
  });

  return res.status(204).send();
}

module.exports = {
  getMe,
  updateMe,
  getHistory,
  deleteHistory,
};
