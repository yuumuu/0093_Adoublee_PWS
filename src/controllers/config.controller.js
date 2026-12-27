const asyncHandler = require('../utils/asyncHandler');
const { requireString, optionalString, requireArrayOfStrings, requireBoolean } = require('../utils/validators');
const { parsePagination } = require('../utils/pagination');
const configService = require('../services/config.service');
const auditService = require('../services/audit.service');

const index = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query);
  const result = await configService.list(req.user, { search: req.query.search }, pagination);
  return res.status(200).json(result);
});

const store = asyncHandler(async (req, res) => {
  const name = requireString(req.body.name, 'name');
  const key_columns = requireArrayOfStrings(req.body.key_columns, 'key_columns', { minItems: 1 });
  const normalize_case =
    req.body.normalize_case !== undefined ? requireBoolean(req.body.normalize_case, 'normalize_case') : true;
  const normalize_trim =
    req.body.normalize_trim !== undefined ? requireBoolean(req.body.normalize_trim, 'normalize_trim') : true;

  const config = await configService.create(req.user, {
    name,
    key_columns,
    normalize_case,
    normalize_trim,
  });

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'config.created',
    targetType: 'Config',
    targetId: config.id,
    ip: req.ip,
  });

  return res.status(201).json({ data: config.toSafeJSON() });
});

const show = asyncHandler(async (req, res) => {
  const config = await configService.findOwnedOrFail(req.user, req.params.id);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'config.viewed',
    targetType: 'Config',
    targetId: config.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: config.toSafeJSON() });
});

const update = asyncHandler(async (req, res) => {
  const config = await configService.findOwnedOrFail(req.user, req.params.id);
  const payload = {};

  if (req.body.name !== undefined) {
    payload.name = optionalString(req.body.name, 'name', { min: 1 });
  }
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
    action: 'config.updated',
    targetType: 'Config',
    targetId: config.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: config.toSafeJSON() });
});

const destroy = asyncHandler(async (req, res) => {
  const config = await configService.findOwnedOrFail(req.user, req.params.id);
  await configService.remove(config);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'config.deleted',
    targetType: 'Config',
    targetId: config.id,
    ip: req.ip,
  });

  return res.status(204).send();
});

module.exports = {
  index,
  store,
  show,
  update,
  destroy,
};
