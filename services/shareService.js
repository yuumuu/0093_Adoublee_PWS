const { Op } = require('sequelize');
const { Share, Report, ReportGroup, User, sequelize } = require('../models');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { generateRandomToken, hashToken } = require('../utils/jwt');
const { formatPaginatedResponse, getLikeOperator } = require('../utils/pagination');

async function list(user, filters = {}, pagination = { page: 1, perPage: 20, limit: 20, offset: 0 }, isAdmin = false) {
  const where = {};
  if (!isAdmin) {
    where.user_id = user.id;
  } else if (filters.user_id) {
    where.user_id = Number(filters.user_id);
  }

  if (filters.status) {
    const now = new Date();
    const statusConditions = [];
    String(filters.status)
      .split(',')
      .map((s) => s.trim())
      .forEach((status) => {
        if (status === 'active') {
          statusConditions.push({
            revoked_at: null,
            expires_at: { [Op.gt]: now },
          });
        } else if (status === 'expired') {
          statusConditions.push({
            expires_at: { [Op.lte]: now },
          });
        } else if (status === 'revoked') {
          statusConditions.push({
            revoked_at: { [Op.ne]: null },
          });
        }
      });
    if (statusConditions.length > 0) {
      where[Op.or] = statusConditions;
    }
  }

  const reportInclude = {
    model: Report,
    as: 'report',
    attributes: ['id', 'title', 'duplicate_group_count'],
  };

  if (filters.search) {
    const likeOp = getLikeOperator(sequelize);
    reportInclude.where = { title: { [likeOp]: `%${filters.search}%` } };
  }

  const include = [reportInclude];
  if (isAdmin) {
    include.push({ model: User, as: 'user', attributes: ['id', 'name', 'email'] });
  }

  const { count, rows } = await Share.findAndCountAll({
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
  const include = [{ model: Report, as: 'report', attributes: ['id', 'title', 'duplicate_group_count'] }];
  if (isAdmin) {
    include.push({ model: User, as: 'user', attributes: ['id', 'name', 'email'] });
  }

  const share = await Share.findOne({ where, include });
  if (!share) {
    throw AppError.notFound('Tautan berbagi tidak ditemukan.');
  }
  return share;
}

async function create(user, { report_id, expires_in_days }, isAdmin = false) {
  const reportWhere = isAdmin ? { id: Number(report_id) } : { id: Number(report_id), user_id: user.id };
  const report = await Report.findOne({ where: reportWhere });
  if (!report) {
    throw AppError.notFound('Laporan tidak ditemukan.');
  }

  const plainToken = generateRandomToken();
  const tokenHash = hashToken(plainToken);
  const expiresAt = new Date(Date.now() + Number(expires_in_days) * 24 * 60 * 60 * 1000);

  const share = await Share.create({
    user_id: user.id,
    report_id: report.id,
    token_hash: tokenHash,
    expires_at: expiresAt,
    revoked_at: null,
  });

  return {
    token: plainToken,
    url: `${env.appUrl}/api/v1/public/shares/${plainToken}`,
    expires_at: share.expires_at,
    share: share.toSafeJSON(),
  };
}

async function update(share, { expires_in_days }) {
  const expiresAt = new Date(Date.now() + Number(expires_in_days) * 24 * 60 * 60 * 1000);
  await share.update({ expires_at: expiresAt });
  return share;
}

async function revoke(share) {
  await share.update({ revoked_at: new Date() });
  return share;
}

async function remove(share) {
  await share.destroy();
}

async function getPublicReport(plainToken) {
  const tokenHash = hashToken(plainToken);
  const share = await Share.findOne({
    where: { token_hash: tokenHash },
    include: [{ model: Report, as: 'report' }],
  });

  if (!share || !share.isActive() || !share.report) {
    throw AppError.notFound('Tautan berbagi tidak valid atau telah kedaluwarsa.');
  }

  const groups = await ReportGroup.findAll({
    where: { report_id: share.report.id },
    order: [['id', 'ASC']],
    limit: env.limits.maxShareGroups,
  });

  return {
    title: share.report.title,
    summary: share.report.summary,
    notes: share.report.notes,
    duplicate_group_count: share.report.duplicate_group_count,
    affected_row_count: share.report.affected_row_count,
    groups: groups.map((g) => ({
      key_value: g.key_value,
      row_numbers: g.row_numbers || [],
      row_count: g.row_count,
    })),
  };
}

module.exports = {
  list,
  findOwnedOrFail,
  create,
  update,
  revoke,
  remove,
  getPublicReport,
};
