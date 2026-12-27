const { Op } = require('sequelize');
const { Report, ReportGroup, Analysis, User, sequelize } = require('../models');
const AppError = require('../utils/AppError');
const { formatPaginatedResponse, getLikeOperator } = require('../utils/pagination');

async function list(user, filters = {}, pagination = { page: 1, perPage: 20, limit: 20, offset: 0 }, isAdmin = false) {
  const where = {};
  if (!isAdmin) {
    where.user_id = user.id;
  } else if (filters.user_id) {
    where.user_id = Number(filters.user_id);
  }

  if (filters.search) {
    const likeOp = getLikeOperator(sequelize);
    where.title = { [likeOp]: `%${filters.search}%` };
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

  const include = [{ model: Analysis, as: 'analysis', attributes: ['id', 'label', 'status'] }];
  if (isAdmin) {
    include.push({ model: User, as: 'user', attributes: ['id', 'name', 'email'] });
  }

  const { count, rows } = await Report.findAndCountAll({
    where,
    include,
    order: [['id', 'DESC']],
    limit: pagination.limit,
    offset: pagination.offset,
  });

  return formatPaginatedResponse(
    rows.map((r) => r.toSafeJSON()),
    count,
    pagination.page,
    pagination.perPage
  );
}

async function findOwnedOrFail(user, id, isAdmin = false, withGroups = false) {
  const where = isAdmin ? { id: Number(id) } : { id: Number(id), user_id: user.id };
  const include = [{ model: Analysis, as: 'analysis', attributes: ['id', 'label', 'status'] }];
  if (isAdmin) {
    include.push({ model: User, as: 'user', attributes: ['id', 'name', 'email'] });
  }
  if (withGroups) {
    include.push({ model: ReportGroup, as: 'groups' });
  }

  const report = await Report.findOne({ where, include });
  if (!report) {
    throw AppError.notFound('Laporan tidak ditemukan.');
  }
  return report;
}

async function update(report, data) {
  const payload = {};
  if (data.title !== undefined) payload.title = data.title;
  if (data.notes !== undefined) payload.notes = data.notes;

  await report.update(payload);
  return report;
}

async function remove(report) {
  await report.destroy();
}

async function listGroups(report, filters = {}, pagination = { page: 1, perPage: 20, limit: 20, offset: 0 }) {
  const where = { report_id: report.id };
  if (filters.search) {
    const likeOp = getLikeOperator(sequelize);
    where.key_value = { [likeOp]: `%${filters.search}%` };
  }

  const { count, rows } = await ReportGroup.findAndCountAll({
    where,
    order: [['id', 'ASC']],
    limit: pagination.limit,
    offset: pagination.offset,
  });

  return formatPaginatedResponse(
    rows.map((g) => g.toSafeJSON()),
    count,
    pagination.page,
    pagination.perPage
  );
}

async function exportCsv(report, format = 'csv') {
  if (String(format).toLowerCase() !== 'csv') {
    throw AppError.unprocessable('Format unduhan yang didukung hanya csv.');
  }

  const groups = await ReportGroup.findAll({
    where: { report_id: report.id },
    order: [['id', 'ASC']],
  });

  const lines = ['key_value,row_count,row_numbers'];
  for (const group of groups) {
    const escapedKey = String(group.key_value).replace(/"/g, '""');
    const rowNumbers = Array.isArray(group.row_numbers) ? group.row_numbers.join(' ') : '';
    lines.push(`"${escapedKey}",${group.row_count},"${rowNumbers}"`);
  }

  return `${lines.join('\n')}\n`;
}

module.exports = {
  list,
  findOwnedOrFail,
  update,
  remove,
  listGroups,
  exportCsv,
};
