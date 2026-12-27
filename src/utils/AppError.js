/**
 * Error khusus aplikasi yang dirender dalam format RFC 7807 (application/problem+json).
 */
class AppError extends Error {
  constructor(status, title, detail, options = {}) {
    super(detail || title);
    this.name = 'AppError';
    this.status = status;
    this.title = title;
    this.detail = detail || title;
    this.type = options.type || 'about:blank';
    this.errors = options.errors || undefined;
  }

  static badRequest(detail = 'Permintaan tidak valid.', errors) {
    return new AppError(400, 'Bad Request', detail, { errors });
  }

  static unauthorized(detail = 'Email atau password salah / token tidak valid.') {
    return new AppError(401, 'Not Authenticated', detail);
  }

  static forbidden(detail = 'Anda tidak memiliki hak akses untuk aksi ini.') {
    return new AppError(403, 'Forbidden', detail);
  }

  static notFound(detail = 'Resource tidak ditemukan.') {
    return new AppError(404, 'Not Found', detail);
  }

  static conflict(detail = 'Terjadi konflik dengan status data saat ini.') {
    return new AppError(409, 'Conflict', detail);
  }

  static unprocessable(detail = 'Validasi input gagal.', errors) {
    return new AppError(422, 'Unprocessable Entity', detail, {
      type: 'https://adoublee.api/problems/validation-error',
      errors,
    });
  }

  static tooManyRequests(detail = 'Terlalu banyak permintaan. Coba lagi nanti.') {
    return new AppError(429, 'Too Many Requests', detail);
  }
}

module.exports = AppError;
