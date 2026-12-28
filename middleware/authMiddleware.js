const { User } = require('../models');
const AppError = require('../utils/AppError');
const { verifyAccessToken } = require('../utils/jwt');

/**
 * Ekstrak dan bersihkan token JWT dari header Authorization.
 * Toleran terhadap spasi berlebih, tanda kutip tidak sengaja ("..."),
 * dan awalan ganda seperti "Bearer Bearer <token>".
 */
function extractBearerToken(rawHeader) {
  if (!rawHeader || typeof rawHeader !== 'string') {
    return null;
  }

  let value = rawHeader.trim();
  if (!/^Bearer\s+/i.test(value)) {
    return null;
  }

  // Lepas awalan "Bearer " (termasuk bila ditempel dua kali di Swagger UI).
  while (/^Bearer\s+/i.test(value)) {
    value = value.replace(/^Bearer\s+/i, '').trim();
  }

  // Lepas tanda kutip pembungkus jika pengguna menyalin token langsung dari JSON.
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }

  return value || null;
}

/**
 * Middleware autentikasi JWT (Express 5 native async error handling).
 */
async function authMiddleware(req, res, next) {
  const token = extractBearerToken(req.headers.authorization || '');
  if (!token) {
    throw AppError.unauthorized(
      'Header Authorization Bearer token wajib disertakan. Salin nilai access_token dari POST /api/v1/auth/login.'
    );
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw AppError.unauthorized(
        'Access token telah kedaluwarsa. Silakan login ulang atau refresh token.'
      );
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
