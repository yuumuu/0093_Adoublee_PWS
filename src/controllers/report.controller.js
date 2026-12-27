const asyncHandler = require('../utils/asyncHandler');
const { optionalString } = require('../utils/validators');
const { parsePagination } = require('../utils/pagination');
const reportService = require('../services/report.service');
const auditService = require('../services/audit.service');

const index = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const filters = {
    search: req.query.search,
    from: req.query.from,
    to: req.query.to,
  };

  const result = await reportService.list(req.user, filters, pagination);
  return res.status(200).json(result);
});

const show = asyncHandler(async (req, res) => {
  const report = await reportService.findOwnedOrFail(req.user, req.params.id, false, true);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'report.viewed',
    targetType: 'Report',
    targetId: report.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: report.toSafeJSON() });
});

const update = asyncHandler(async (req, res) => {
  const report = await reportService.findOwnedOrFail(req.user, req.params.id);
  const payload = {};

  if (req.body.title !== undefined) {
    payload.title = optionalString(req.body.title, 'title', { min: 1 });
  }
  if (req.body.notes !== undefined) {
    payload.notes = req.body.notes === null ? null : optionalString(req.body.notes, 'notes', { max: 5000 });
  }

  await reportService.update(report, payload);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'report.updated',
    targetType: 'Report',
    targetId: report.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: report.toSafeJSON() });
});

const destroy = asyncHandler(async (req, res) => {
  const report = await reportService.findOwnedOrFail(req.user, req.params.id);
  await reportService.remove(report);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'report.deleted',
    targetType: 'Report',
    targetId: report.id,
    ip: req.ip,
  });

  return res.status(204).send();
});

const groups = asyncHandler(async (req, res) => {
  const report = await reportService.findOwnedOrFail(req.user, req.params.id);
  const pagination = parsePagination(req.query);
  const result = await reportService.listGroups(report, { search: req.query.search }, pagination);

  return res.status(200).json(result);
});

const exportReport = asyncHandler(async (req, res) => {
  const report = await reportService.findOwnedOrFail(req.user, req.params.id);
  const format = req.query.format || 'csv';
  const csv = await reportService.exportCsv(report, format);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="laporan_${report.id}.csv"`);
  return res.status(200).send(csv);
});

module.exports = {
  index,
  show,
  update,
  destroy,
  groups,
  exportReport,
};
