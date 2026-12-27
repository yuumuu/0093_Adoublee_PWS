const asyncHandler = require('../utils/asyncHandler');
const { requirePositiveInt, requireEnum } = require('../utils/validators');
const { parsePagination } = require('../utils/pagination');
const shareService = require('../services/share.service');
const auditService = require('../services/audit.service');

const ALLOWED_EXPIRE_DAYS = [1, 7, 30];

const index = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const filters = {
    search: req.query.search,
    status: req.query.status,
  };

  const result = await shareService.list(req.user, filters, pagination);
  return res.status(200).json(result);
});

const store = asyncHandler(async (req, res) => {
  const report_id = requirePositiveInt(req.body.report_id, 'report_id');
  const expires_in_days = requireEnum(
    Number(req.body.expires_in_days),
    'expires_in_days',
    ALLOWED_EXPIRE_DAYS
  );

  const result = await shareService.create(req.user, { report_id, expires_in_days });

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'share.created',
    targetType: 'Share',
    targetId: result.share.id,
    ip: req.ip,
  });

  return res.status(201).json(result);
});

const show = asyncHandler(async (req, res) => {
  const share = await shareService.findOwnedOrFail(req.user, req.params.id);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'share.viewed',
    targetType: 'Share',
    targetId: share.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: share.toSafeJSON() });
});

const update = asyncHandler(async (req, res) => {
  const share = await shareService.findOwnedOrFail(req.user, req.params.id);
  const expires_in_days = requireEnum(
    Number(req.body.expires_in_days),
    'expires_in_days',
    ALLOWED_EXPIRE_DAYS
  );

  await shareService.update(share, { expires_in_days });

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'share.updated',
    targetType: 'Share',
    targetId: share.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: share.toSafeJSON() });
});

const revoke = asyncHandler(async (req, res) => {
  const share = await shareService.findOwnedOrFail(req.user, req.params.id);
  await shareService.revoke(share);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'share.revoked',
    targetType: 'Share',
    targetId: share.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: share.toSafeJSON() });
});

const destroy = asyncHandler(async (req, res) => {
  const share = await shareService.findOwnedOrFail(req.user, req.params.id);
  await shareService.remove(share);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'share.deleted',
    targetType: 'Share',
    targetId: share.id,
    ip: req.ip,
  });

  return res.status(204).send();
});

const publicShow = asyncHandler(async (req, res) => {
  const data = await shareService.getPublicReport(req.params.token);
  return res.status(200).json({ data });
});

module.exports = {
  index,
  store,
  show,
  update,
  revoke,
  destroy,
  publicShow,
};
