const path = require('path');
const { Op } = require('sequelize');
const { Source, Analysis, User, sequelize } = require('../models');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { formatPaginatedResponse, getLikeOperator } = require('../utils/pagination');
const { parseTabularBuffer } = require('../utils/fileParser');
const {
  isGoogleSheetsUrl,
  parseGoogleSheetsUrl,
  detectExtensionFromUrl,
  fetchWithSsrfGuard,
} = require('../utils/ssrfGuard');
const storageService = require('./storageService');

const ALLOWED_EXTENSIONS = ['csv', 'xlsx'];

function deriveLinkName(rawUrl) {
  try {
    const pathname = new URL(rawUrl).pathname || '/';
    const base = path.basename(pathname);
    if (!base || base === '/') return 'sumber-tautan';
    const withoutExt = path.basename(base, path.extname(base));
    return withoutExt || 'sumber-tautan';
  } catch (_) {
    return 'sumber-tautan';
  }
}

async function list(user, filters = {}, pagination = { page: 1, perPage: 20, limit: 20, offset: 0 }, isAdmin = false) {
  const where = {};
  if (!isAdmin) {
    where.user_id = user.id;
  } else if (filters.user_id) {
    where.user_id = Number(filters.user_id);
  }

  if (filters.search) {
    const likeOp = getLikeOperator(sequelize);
    where.name = { [likeOp]: `%${filters.search}%` };
  }
  if (filters.type) {
    where.type = filters.type;
  }
  if (filters.from || filters.to) {
    where.createdAt = {};
    if (filters.from) where.createdAt[Op.gte] = new Date(filters.from);
    if (filters.to) {
      const end = new Date(filters.to);
      end.setHours(23, 59, 59, 999);
      where.createdAt[Op.lte] = end;
    }
  }

  const include = isAdmin
    ? [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }]
    : [];

  const { count, rows } = await Source.findAndCountAll({
    where,
    include,
    order: [['id', 'DESC']],
    limit: pagination.limit,
    offset: pagination.offset,
  });

  return formatPaginatedResponse(
    rows.map((s) => s.toSafeJSON()),
    count,
    pagination.page,
    pagination.perPage
  );
}

async function findOwnedOrFail(user, id, isAdmin = false) {
  const where = isAdmin ? { id: Number(id) } : { id: Number(id), user_id: user.id };
  const include = isAdmin
    ? [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }]
    : [];
  const source = await Source.findOne({ where, include });
  if (!source) {
    throw AppError.notFound('Sumber data tidak ditemukan.');
  }
  return source;
}

async function createFromFile(user, file) {
  const ext = path.extname(file.originalname || '').replace('.', '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    throw AppError.unprocessable('Hanya berkas .csv dan .xlsx yang diperbolehkan.');
  }

  if (file.size > env.limits.maxUploadSizeBytes) {
    throw AppError.unprocessable(`Ukuran berkas maksimal ${env.limits.maxUploadSizeKb} KB.`);
  }

  const parsed = await parseTabularBuffer(file.buffer, ext, {
    maxRows: env.limits.maxRows,
    maxColumns: env.limits.maxColumns,
  });

  const saved = await storageService.saveFile({
    userId: user.id,
    originalName: file.originalname,
    buffer: file.buffer,
    mimeType: file.mimetype,
  });

  const nameWithoutExt = path.basename(file.originalname, path.extname(file.originalname));

  return Source.create({
    user_id: user.id,
    type: 'file',
    name: nameWithoutExt || 'sumber-file',
    original_name: file.originalname,
    storage_path: saved.storagePath,
    file_content: saved.fileContent,
    source_url: null,
    sheet_gid: null,
    columns: parsed.columns,
    row_count: parsed.rowCount,
    status: 'ready',
  });
}

async function createFromLink(user, sourceUrl) {
  if (!/^https:\/\//i.test(sourceUrl)) {
    throw AppError.unprocessable('Hanya tautan HTTPS yang diperbolehkan.');
  }

  let targetUrl = sourceUrl;
  let sheetGid = null;

  try {
    if (isGoogleSheetsUrl(sourceUrl)) {
      const sheetInfo = parseGoogleSheetsUrl(sourceUrl);
      targetUrl = sheetInfo.exportUrl;
      sheetGid = sheetInfo.gid;
    }

    const buffer = await fetchWithSsrfGuard(targetUrl, env.limits.maxUploadSizeBytes);
    const ext = detectExtensionFromUrl(sourceUrl, buffer);
    const parsed = await parseTabularBuffer(buffer, ext, {
      maxRows: env.limits.maxRows,
      maxColumns: env.limits.maxColumns,
    });

    return await Source.create({
      user_id: user.id,
      type: 'link',
      name: deriveLinkName(sourceUrl),
      original_name: null,
      storage_path: null,
      file_content: null,
      source_url: sourceUrl,
      sheet_gid: sheetGid,
      columns: parsed.columns,
      row_count: parsed.rowCount,
      status: 'ready',
    });
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw AppError.unprocessable(err.message);
  }
}

async function rename(source, name) {
  await source.update({ name });
  return source;
}

async function remove(source) {
  const activeAnalysisCount = await Analysis.count({
    where: {
      source_id: source.id,
      status: { [Op.in]: ['queued', 'processing'] },
    },
  });

  if (activeAnalysisCount > 0) {
    throw AppError.conflict(
      'Tidak dapat menghapus sumber karena masih ada analisis dengan status antre atau diproses.'
    );
  }

  await storageService.deleteFile(source);
  await source.destroy();
}

module.exports = {
  list,
  findOwnedOrFail,
  createFromFile,
  createFromLink,
  rename,
  remove,
};
