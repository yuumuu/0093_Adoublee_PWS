const path = require('path');
const { Op } = require('sequelize');
const { Analysis, Source, Config, Report, ReportGroup, User, sequelize } = require('../models');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { formatPaginatedResponse, getLikeOperator } = require('../utils/pagination');
const { parseTabularBuffer, detectDuplicates } = require('../utils/fileParser');
const {
  isGoogleSheetsUrl,
  parseGoogleSheetsUrl,
  detectExtensionFromUrl,
  fetchWithSsrfGuard,
} = require('../utils/ssrfGuard');
const storageService = require('./storageService');
const aiService = require('./aiService');

async function loadRowsFromSource(source) {
  if (source.type === 'file') {
    const buffer = await storageService.readFileBuffer(source);
    const ext = path.extname(source.original_name || source.storage_path || '.csv').replace('.', '') || 'csv';
    const parsed = await parseTabularBuffer(buffer, ext, {
      maxRows: env.limits.maxRows,
      maxColumns: env.limits.maxColumns,
    });
    return parsed.rows;
  }

  let targetUrl = source.source_url;
  if (isGoogleSheetsUrl(targetUrl)) {
    targetUrl = parseGoogleSheetsUrl(targetUrl).exportUrl;
  }

  const buffer = await fetchWithSsrfGuard(targetUrl, env.limits.maxUploadSizeBytes);
  const ext = detectExtensionFromUrl(source.source_url, buffer);
  const parsed = await parseTabularBuffer(buffer, ext, {
    maxRows: env.limits.maxRows,
    maxColumns: env.limits.maxColumns,
  });
  return parsed.rows;
}

async function runAnalysis(analysis) {
  await analysis.update({
    status: 'processing',
    started_at: new Date(),
    error_message: null,
  });

  const source = await Source.findByPk(analysis.source_id);
  const config = await Config.findByPk(analysis.config_id);

  if (!source || !config) {
    await analysis.update({
      status: 'failed',
      error_message: 'Sumber atau konfigurasi tidak ditemukan.',
      finished_at: new Date(),
    });
    return analysis.reload({ include: [{ model: Source, as: 'source' }, { model: Config, as: 'config' }, { model: Report, as: 'report' }] });
  }

  let rows;
  let detection;
  try {
    rows = await loadRowsFromSource(source);
    detection = detectDuplicates(rows, {
      keyColumns: config.key_columns || [],
      normalizeCase: Boolean(config.normalize_case),
      normalizeTrim: Boolean(config.normalize_trim),
    });
  } catch (err) {
    await analysis.update({
      status: 'failed',
      error_message: `Gagal memproses data: ${err.message}`,
      finished_at: new Date(),
    });
    return analysis.reload({ include: [{ model: Source, as: 'source' }, { model: Config, as: 'config' }, { model: Report, as: 'report' }] });
  }

  const stats = {
    total_rows: detection.totalRows,
    duplicate_group_count: detection.duplicateGroupCount,
    affected_row_count: detection.affectedRowCount,
  };

  let aiResult = { summary: null, model: null, error: null };
  if (analysis.ai_consent_at) {
    aiResult = await aiService.summarizeDuplicates({
      userId: analysis.user_id,
      stats,
      config: {
        key_columns: config.key_columns || [],
        normalize_case: Boolean(config.normalize_case),
        normalize_trim: Boolean(config.normalize_trim),
      },
      samples: rows.slice(0, env.ai.sampleRows),
    });
  }

  await sequelize.transaction(async (transaction) => {
    await Report.destroy({ where: { analysis_id: analysis.id }, transaction });

    const report = await Report.create(
      {
        analysis_id: analysis.id,
        user_id: analysis.user_id,
        title: analysis.label,
        summary: aiResult.summary,
        duplicate_group_count: stats.duplicate_group_count,
        affected_row_count: stats.affected_row_count,
        ai_model: aiResult.model,
      },
      { transaction }
    );

    if (detection.duplicateGroups.length > 0) {
      const groupPayloads = detection.duplicateGroups.map((group) => ({
        report_id: report.id,
        key_value: group.key_value,
        row_numbers: group.row_numbers,
        row_count: group.row_count,
      }));
      await ReportGroup.bulkCreate(groupPayloads, { transaction });
    }

    await analysis.update(
      {
        status: 'done',
        error_message: aiResult.error || null,
        finished_at: new Date(),
      },
      { transaction }
    );
  });

  return analysis.reload({
    include: [
      { model: Source, as: 'source' },
      { model: Config, as: 'config' },
      { model: Report, as: 'report' },
    ],
  });
}

async function list(user, filters = {}, pagination = { page: 1, perPage: 20, limit: 20, offset: 0 }, isAdmin = false) {
  const where = {};
  if (!filters.include_hidden) {
    where.hidden_at = null;
  }
  if (!isAdmin) {
    where.user_id = user.id;
  } else if (filters.user_id) {
    where.user_id = Number(filters.user_id);
  }

  if (filters.search) {
    const likeOp = getLikeOperator(sequelize);
    where.label = { [likeOp]: `%${filters.search}%` };
  }
  if (filters.status) {
    where.status = filters.status;
  }
  if (filters.source_id) {
    where.source_id = Number(filters.source_id);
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

  const include = [
    { model: Source, as: 'source' },
    { model: Config, as: 'config' },
    { model: Report, as: 'report', attributes: ['id'] },
  ];
  if (isAdmin) {
    include.push({ model: User, as: 'user', attributes: ['id', 'name', 'email'] });
  }

  const { count, rows } = await Analysis.findAndCountAll({
    where,
    include,
    order: [['id', 'DESC']],
    limit: pagination.limit,
    offset: pagination.offset,
  });

  return formatPaginatedResponse(
    rows.map((a) => a.toSafeJSON()),
    count,
    pagination.page,
    pagination.perPage
  );
}

async function findOwnedOrFail(user, id, isAdmin = false) {
  const where = isAdmin ? { id: Number(id) } : { id: Number(id), user_id: user.id };
  const include = [
    { model: Source, as: 'source' },
    { model: Config, as: 'config' },
    { model: Report, as: 'report', attributes: ['id'] },
  ];
  if (isAdmin) {
    include.push({ model: User, as: 'user', attributes: ['id', 'name', 'email'] });
  }

  const analysis = await Analysis.findOne({ where, include });

  if (!analysis) {
    throw AppError.notFound('Analisis tidak ditemukan.');
  }
  return analysis;
}

async function createAndProcess(user, { source_id, config_id, label, ai_consent }, isAdmin = false) {
  const sourceWhere = isAdmin ? { id: Number(source_id) } : { id: Number(source_id), user_id: user.id };
  const source = await Source.findOne({ where: sourceWhere });
  if (!source) {
    throw AppError.notFound('Sumber data tidak ditemukan.');
  }

  const configWhere = isAdmin ? { id: Number(config_id) } : { id: Number(config_id), user_id: user.id };
  const config = await Config.findOne({ where: configWhere });
  if (!config) {
    throw AppError.notFound('Konfigurasi tidak ditemukan.');
  }

  const analysis = await Analysis.create({
    user_id: user.id,
    source_id: source.id,
    config_id: config.id,
    label: label || config.name,
    status: 'queued',
    ai_consent_at: ai_consent ? new Date() : null,
  });

  return runAnalysis(analysis);
}

async function update(user, analysis, { label, config_id }, isAdmin = false) {
  if (analysis.status === 'processing') {
    throw AppError.conflict('Analisis sedang diproses, tidak dapat diperbarui.');
  }

  const payload = {};
  if (label !== undefined) payload.label = label;

  let shouldRerun = false;
  if (config_id !== undefined) {
    const configWhere = isAdmin ? { id: Number(config_id) } : { id: Number(config_id), user_id: user.id };
    const config = await Config.findOne({ where: configWhere });
    if (!config) {
      throw AppError.notFound('Konfigurasi tidak ditemukan.');
    }
    if (analysis.config_id !== config.id) {
      payload.config_id = config.id;
      shouldRerun = true;
    }
  }

  await analysis.update(payload);

  if (shouldRerun) {
    return runAnalysis(analysis);
  }

  return analysis.reload({
    include: [
      { model: Source, as: 'source' },
      { model: Config, as: 'config' },
      { model: Report, as: 'report', attributes: ['id'] },
    ],
  });
}

async function retry(analysis) {
  if (analysis.status !== 'failed') {
    throw AppError.conflict('Hanya analisis dengan status failed yang dapat diulang.');
  }

  await analysis.update({
    status: 'queued',
    error_message: null,
    started_at: null,
    finished_at: null,
  });

  return runAnalysis(analysis);
}

async function remove(analysis) {
  if (analysis.status === 'processing') {
    throw AppError.conflict('Analisis sedang diproses, tidak dapat dihapus.');
  }

  await analysis.destroy();
}

async function hideFromHistory(analysis) {
  await analysis.update({ hidden_at: new Date() });
}

module.exports = {
  list,
  findOwnedOrFail,
  createAndProcess,
  update,
  retry,
  remove,
  hideFromHistory,
  runAnalysis,
};
