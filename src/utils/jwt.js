const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

// Daftar hitam (blacklist) jti token di memori untuk mendukung logout.
// Catatan: pada deployment multi-instance/serverless, produksi dapat memakai Redis/DB.
const blacklistedTokens = new Map();

function cleanupExpiredBlacklist() {
  const nowSec = Math.floor(Date.now() / 1000);
  for (const [jti, exp] of blacklistedTokens.entries()) {
    if (exp <= nowSec) {
      blacklistedTokens.delete(jti);
    }
  }
}

/**
 * Buat JWT access token (HS256) dengan klaim sub (user id), role, dan jti unik.
 */
function signAccessToken(user) {
  const jti = crypto.randomUUID();
  const expiresInSeconds = env.jwt.accessTtlMinutes * 60;

  const token = jwt.sign(
    {
      sub: String(user.id),
      role: user.role,
      jti,
    },
    env.jwt.secret,
    {
      algorithm: 'HS256',
      expiresIn: expiresInSeconds,
    }
  );

  return { token, expiresIn: expiresInSeconds };
}

/**
 * Verifikasi JWT access token dan pastikan belum di-blacklist.
 */
function verifyAccessToken(token) {
  cleanupExpiredBlacklist();
  const payload = jwt.verify(token, env.jwt.secret, { algorithms: ['HS256'] });

  if (payload.jti && blacklistedTokens.has(payload.jti)) {
    const err = new Error('Token telah dicabut (logout).');
    err.name = 'TokenRevokedError';
    throw err;
  }

  return payload;
}

/**
 * Masukkan token ke blacklist sampai masa berlakunya habis.
 */
function blacklistAccessToken(token) {
  try {
    const decoded = jwt.decode(token);
    if (decoded && decoded.jti && decoded.exp) {
      blacklistedTokens.set(decoded.jti, decoded.exp);
    }
  } catch (_) {
    // Abaikan jika token sudah tidak dapat didecode saat logout.
  }
}

/**
 * Buat token acak 64 karakter hex (dipakai untuk refresh token & share token).
 */
function generateRandomToken() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Hash token dengan SHA-256 sebelum disimpan ke database.
 * Jadi token asli tidak pernah tersimpan dalam bentuk plain text di DB.
 */
function hashToken(plainToken) {
  return crypto.createHash('sha256').update(String(plainToken)).digest('hex');
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  blacklistAccessToken,
  generateRandomToken,
  hashToken,
};
