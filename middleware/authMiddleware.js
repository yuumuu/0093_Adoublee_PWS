const { User } = require('../models');
const AppError = require('../utils/AppError');
const { verifyAccessToken } = require('../utils/jwt');

/**
 * Middleware autentikasi JWT (Express 5 native async error handling).
 */
async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw AppError.unauthorized('Header Authorization Bearer token wajib disertakan.');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw AppError.unauthorized('Access token kosong.');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw AppError.unauthorized('Access token telah kedaluwarsa.');
    }
    if (err.name === 'TokenRevokedError') {
      throw AppError.unauthorized('Access token telah dicabut (logout).');
    }
    throw AppError.unauthorized('Access token tidak valid.');
  }

  const user = await User.findByPk(Number(payload.sub));
  if (!user || !user.is_active) {
    throw AppError.unauthorized('Akun pengguna tidak ditemukan atau tidak aktif.');
  }

  req.user = user;
  req.accessToken = token;
  next();
}

module.exports = authMiddleware;
