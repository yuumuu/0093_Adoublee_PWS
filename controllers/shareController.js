const { requirePositiveInt, requireEnum } = require('../utils/validators');
const { parsePagination } = require('../utils/pagination');
const shareService = require('../services/shareService');
const auditService = require('../services/auditService');

const ALLOWED_EXPIRE_DAYS = [1, 7, 30];

async function index(req, res) {
  const pagination = parsePagination(req.query);
  const filters = {
    search: req.query.search,
    status: req.query.status,
  };

  const result = await shareService.list(req.user, filters, pagination);
  return res.status(200).json(result);
}

async function store(req, res) {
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
}

async function show(req, res) {
  const share = await shareService.findOwnedOrFail(req.user, req.params.id);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'share.viewed',
    targetType: 'Share',
    targetId: share.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: share.toSafeJSON() });
}

async function update(req, res) {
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
}

async function revoke(req, res) {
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
}

async function destroy(req, res) {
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
}

async function publicShow(req, res) {
  const data = await shareService.getPublicReport(req.params.token);
  return res.status(200).json({ data });
}

module.exports = {
  index,
  store,
  show,
  update,
  revoke,
  destroy,
  publicShow,
};
