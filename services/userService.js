const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { User, sequelize } = require('../models');
const AppError = require('../utils/AppError');
const { formatPaginatedResponse, getLikeOperator } = require('../utils/pagination');

async function list(filters = {}, pagination = { page: 1, perPage: 20, limit: 20, offset: 0 }) {
  const where = {};
  if (filters.search) {
    const likeOp = getLikeOperator(sequelize);
    where[Op.or] = [
      { name: { [likeOp]: `%${filters.search}%` } },
      { email: { [likeOp]: `%${filters.search}%` } },
    ];
  }
  if (filters.role) {
    where.role = filters.role;
  }
  if (filters.is_active !== undefined && filters.is_active !== '') {
    where.is_active = String(filters.is_active) === 'true' || filters.is_active === '1';
  }

  const { count, rows } = await User.findAndCountAll({
    where,
    order: [['id', 'DESC']],
    limit: pagination.limit,
    offset: pagination.offset,
  });

  return formatPaginatedResponse(
    rows.map((u) => u.toSafeJSON()),
    count,
    pagination.page,
    pagination.perPage
  );
}

async function findOrFail(id) {
  const user = await User.findByPk(Number(id));
  if (!user) {
    throw AppError.notFound('Pengguna tidak ditemukan.');
  }
  return user;
}

async function create({ name, email, password, role = 'user', is_active = true }) {
  const passwordHash = await bcrypt.hash(password, 10);
  return User.create({
    name,
    email,
    password: passwordHash,
    role,
    is_active: Boolean(is_active),
  });
}

async function update(user, data) {
  const payload = {};
  if (data.name !== undefined) payload.name = data.name;
  if (data.email !== undefined) payload.email = data.email;
  if (data.password !== undefined) payload.password = await bcrypt.hash(data.password, 10);
  if (data.role !== undefined) payload.role = data.role;
  if (data.is_active !== undefined) payload.is_active = Boolean(data.is_active);

  await user.update(payload);
  return user;
}

async function remove(actor, targetUser) {
  if (actor.id === targetUser.id) {
    throw AppError.conflict('Tidak dapat menghapus akun sendiri.');
  }
  await targetUser.destroy();
}

async function toggleActive(actor, targetUser) {
  if (actor.id === targetUser.id) {
    throw AppError.conflict('Tidak dapat mengubah status akun sendiri.');
  }
  await targetUser.update({ is_active: !targetUser.is_active });
  return targetUser;
}

module.exports = {
  list,
  findOrFail,
  create,
  update,
  remove,
  toggleActive,
};
