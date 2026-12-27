const AppError = require('../utils/AppError');

/**
 * Middleware otorisasi berbasis role (RBAC).
 * Contoh penggunaan: router.use(authenticate, authorizeRole('admin'))
 */
function authorizeRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(AppError.unauthorized('Autentikasi diperlukan.'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(AppError.forbidden('Akses ditolak. Khusus role: ' + allowedRoles.join(', ')));
    }

    return next();
  };
}

module.exports = authorizeRole;
