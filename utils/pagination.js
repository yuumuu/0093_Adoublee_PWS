const { Op } = require('sequelize');

/**
 * Baca query parameter pagination (?page=1&per_page=20).
 * Batas maksimal per_page adalah 50 agar query tetap ringan.
 */
function parsePagination(query = {}) {
  const rawPage = Number.parseInt(query.page, 10);
  const rawPerPage = Number.parseInt(query.per_page, 10);

  const page = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;
  let perPage = Number.isNaN(rawPerPage) || rawPerPage < 1 ? 20 : rawPerPage;
  if (perPage > 50) perPage = 50;

  return {
    page,
    perPage,
    limit: perPage,
    offset: (page - 1) * perPage,
  };
}

/**
 * Format response daftar berhalaman (pagination) yang seragam.
 */
function formatPaginatedResponse(items, total, page, perPage) {
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  return {
    data: items,
    meta: {
      page,
      per_page: perPage,
      total,
      total_pages: totalPages,
      has_next: page < totalPages,
      has_prev: page > 1,
    },
  };
}

/**
 * Operator pencarian teks yang kompatibel di PostgreSQL (iLike) & SQLite (like).
 */
function getLikeOperator(sequelize) {
  return sequelize.getDialect() === 'postgres' ? Op.iLike : Op.like;
}

module.exports = {
  parsePagination,
  formatPaginatedResponse,
  getLikeOperator,
};
