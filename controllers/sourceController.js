const AppError = require('../utils/AppError');
const { requireString } = require('../utils/validators');
const { parsePagination } = require('../utils/pagination');
const sourceService = require('../services/sourceService');
const auditService = require('../services/auditService');

async function index(req, res) {
  const pagination = parsePagination(req.query);
  const filters = {
    search: req.query.search,
    type: req.query.type,
    from: req.query.from,
    to: req.query.to,
  };

  const result = await sourceService.list(req.user, filters, pagination);
  return res.status(200).json(result);
}

async function store(req, res) {
  let source;
  if (req.file) {
    source = await sourceService.createFromFile(req.user, req.file);
  } else if (req.body && req.body.source_url) {
    const sourceUrl = requireString(req.body.source_url, 'source_url', { min: 8, max: 2048 });
    source = await sourceService.createFromLink(req.user, sourceUrl);
  } else {
    throw AppError.unprocessable('Berkas (file) atau tautan (source_url) wajib diisi.');
  }

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'source.created',
    targetType: 'Source',
    targetId: source.id,
    ip: req.ip,
  });

  return res.status(201).json({ data: source.toSafeJSON() });
}

async function show(req, res) {
  const source = await sourceService.findOwnedOrFail(req.user, req.params.id);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'source.viewed',
    targetType: 'Source',
    targetId: source.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: source.toSafeJSON() });
}

async function update(req, res) {
  const source = await sourceService.findOwnedOrFail(req.user, req.params.id);
  const name = requireString(req.body.name, 'name');

  await sourceService.rename(source, name);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'source.updated',
    targetType: 'Source',
    targetId: source.id,
    ip: req.ip,
  });

  return res.status(200).json({ data: source.toSafeJSON() });
}

async function destroy(req, res) {
  const source = await sourceService.findOwnedOrFail(req.user, req.params.id);
  await sourceService.remove(source);

  await auditService.writeLog({
    actorId: req.user.id,
    action: 'source.deleted',
    targetType: 'Source',
    targetId: source.id,
    ip: req.ip,
  });

  return res.status(204).send();
}

module.exports = {
  index,
  store,
  show,
  update,
  destroy,
};
