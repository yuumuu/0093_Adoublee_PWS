const env = require('../config/env');
const AppError = require('../utils/AppError');

/**
 * Handler untuk route yang tidak ditemukan (404).
 */
function notFoundHandler(req, res, next) {
  next(AppError.notFound(`Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`));
}

/**
 * Error-handling middleware global berformat RFC 7807 (application/problem+json).
 * Harus selalu didaftarkan PALING AKHIR setelah seluruh route Express.
 */
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let status = 500;
  let title = 'Internal Server Error';
  let detail = 'Terjadi kesalahan pada server.';
  let type = 'about:blank';
  let errors;

  if (err instanceof AppError) {
    status = err.status;
    title = err.title;
    detail = err.detail;
    type = err.type;
    errors = err.errors;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    title = 'Bad Request';
    detail = 'Format JSON pada request body tidak valid.';
  } else if (err.name === 'SequelizeUniqueConstraintError') {
    status = 422;
    title = 'Unprocessable Entity';
    type = 'https://adoublee.api/problems/validation-error';
    const fields = (err.errors || []).map((e) => e.path).filter(Boolean);
    detail =
      fields.length > 0
        ? `Nilai untuk '${fields.join(', ')}' sudah terdaftar.`
        : 'Data duplikat melanggar aturan unik.';
  } else if (err.name === 'SequelizeValidationError') {
    status = 422;
    title = 'Unprocessable Entity';
    type = 'https://adoublee.api/problems/validation-error';
    errors = (err.errors || []).map((e) => ({ field: e.path, message: e.message }));
    detail = errors[0]?.message || 'Validasi model gagal.';
  } else if (err.status && err.status >= 400 && err.status < 600) {
    status = err.status;
    title = err.name || 'Error';
    detail = err.message || detail;
  }

  if (status >= 500 && !env.isTest) {
    console.error('[ERROR]', err);
  }

  const payload = {
    type,
    title,
    status,
    detail,
    instance: req.originalUrl,
  };

  if (errors) {
    payload.errors = errors;
  }

  if (status >= 500 && env.nodeEnv === 'development') {
    payload.debug = err.message;
  }

  return res.status(status).set('Content-Type', 'application/problem+json').json(payload);
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
