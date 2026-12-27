const { Config, sequelize } = require('../models');
const AppError = require('../utils/AppError');
const { formatPaginatedResponse, getLikeOperator } = require('../utils/pagination');

async function list(user, filters = {}, pagination = { page: 1, perPage: 20, limit: 20, offset: 0 }) {
  const where = { user_id: user.id };
  if (filters.search) {
    const likeOp = getLikeOperator(sequelize);
    where.name = { [likeOp]: `%${filters.search}%` };
  }

  const { count, rows } = await Config.findAndCountAll({
    where,
    order: [['id', 'DESC']],
    limit: pagination.limit,
    offset: pagination.offset,
  });

  return formatPaginatedResponse(
    rows.map((c) => c.toSafeJSON()),
    count,
    pagination.page,
    pagination.perPage
  );
}

async function findOwnedOrFail(user, id) {
  const config = await Config.findOne({ where: { id: Number(id), user_id: user.id } });
  if (!config) {
    throw AppError.notFound('Konfigurasi tidak ditemukan.');
  }
  return config;
}

async function create(user, { name, key_columns, normalize_case = true, normalize_trim = true }) {
  return Config.create({
    user_id: user.id,
    name,
    key_columns,
    normalize_case: Boolean(normalize_case),
    normalize_trim: Boolean(normalize_trim),
  });
}

async function update(config, data) {
  const payload = {};
  if (data.name !== undefined) payload.name = data.name;
  if (data.key_columns !== undefined) payload.key_columns = data.key_columns;
  if (data.normalize_case !== undefined) payload.normalize_case = Boolean(data.normalize_case);
  if (data.normalize_trim !== undefined) payload.normalize_trim = Boolean(data.normalize_trim);

  await config.update(payload);
  return config;
}

async function remove(config) {
  await config.destroy();
}

module.exports = {
  list,
  findOwnedOrFail,
  create,
  update,
  remove,
};
