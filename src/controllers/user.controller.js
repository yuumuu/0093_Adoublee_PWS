const asyncHandler = require('../utils/asyncHandler');
const { requireString } = require('../utils/validators');
const { parsePagination } = require('../utils/pagination');
const analysisService = require('../services/analysis.service');
const auditService = require('../services/audit.service');

const getMe = asyncHandler(async (req, res) => {
  return res.status(200).json({ data: req.user.toSafeJSON() });
});

const updateMe = asyncHandler(async (req, res) => {
  const name = requireString(req.body.name, 'name');
  await req.user.update({ name });
  return res.status(200).json({ data: req.user.toSafeJSON() });
});

const getHistory = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const filters = {
    search: req.query.search,
    source_id: req.query.source_id,
    from: req.query.from,
    to: req.query.to,
  };

  const result = await analysisService.list(req.user, filters, pagination);
  await auditService.writeLog({
    actorId: req.user.id,
    action: 'history.viewed',
    targetType: 'History',
    targetId: 0,
    ip: req.ip,
  });

  return res.status(200).json(result);
});

const deleteHistory = asyncHandler(async (req, res) => {
  const analysis = await analysisService.findOwnedOrFail(req.user, req.params.id);
  await analysisService.hideFromHistory(analysis);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'history.deleted',
    targetType: 'Analysis',
    targetId: analysis.id,
    ip: req.ip,
  });

  return res.status(204).send();
});

module.exports = {
  getMe,
  updateMe,
  getHistory,
  deleteHistory,
};
