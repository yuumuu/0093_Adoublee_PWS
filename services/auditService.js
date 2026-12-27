const { AuditLog, User } = require('../models');
const { formatPaginatedResponse } = require('../utils/pagination');

async function writeLog({ actorId = null, action, targetType, targetId = 0, ip = null }) {
  try {
    await AuditLog.create({
      actor_id: actorId,
      action,
      target_type: targetType,
      target_id: targetId || 0,
      ip: ip ? String(ip).slice(0, 45) : null,
    });
  } catch (err) {
    console.error('[AUDIT LOG ERROR]', err.message);
  }
}

async function listLogs(filters = {}, pagination = { page: 1, perPage: 20, limit: 20, offset: 0 }) {
  const where = {};
  if (filters.action) {
    where.action = filters.action;
  }
  if (filters.actor_id) {
    where.actor_id = Number(filters.actor_id);
  }

  const { count, rows } = await AuditLog.findAndCountAll({
    where,
    include: [
      {
        model: User,
        as: 'actor',
        attributes: ['id', 'name', 'email', 'role', 'is_active', 'createdAt', 'updatedAt'],
      },
    ],
    order: [['id', 'DESC']],
    limit: pagination.limit,
    offset: pagination.offset,
  });

  return formatPaginatedResponse(
    rows.map((log) => log.toSafeJSON()),
    count,
    pagination.page,
    pagination.perPage
  );
}

module.exports = {
  writeLog,
  listLogs,
};
