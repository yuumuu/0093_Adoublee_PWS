const bcrypt = require('bcryptjs');
const { User, RefreshToken } = require('../models');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const {
  signAccessToken,
  blacklistAccessToken,
  generateRandomToken,
  hashToken,
} = require('../utils/jwt');
const auditService = require('./audit.service');

// Pelacakan percobaan login gagal di memori (email & IP).
const loginFailureMap = new Map();

function getFailureRecord(key) {
  const record = loginFailureMap.get(key);
  if (!record) return { count: 0, expiresAt: 0 };
  if (Date.now() > record.expiresAt) {
    loginFailureMap.delete(key);
    return { count: 0, expiresAt: 0 };
  }
  return record;
}

function incrementFailure(key) {
  const decayMs = env.rateLimit.loginFailureDecayMinutes * 60 * 1000;
  const current = getFailureRecord(key);
  const nextCount = current.count + 1;
  const expiresAt = current.expiresAt || Date.now() + decayMs;
  loginFailureMap.set(key, { count: nextCount, expiresAt });
}

function clearFailures(email, ip) {
  loginFailureMap.delete(`email:${email}`);
  loginFailureMap.delete(`ip:${ip}`);
}

/**
 * Terbitkan pasangan JWT access token + refresh token (disimpan ter-hash di DB).
 */
async function issueTokens(user) {
  const { token: accessToken, expiresIn } = signAccessToken(user);
  const refreshToken = generateRandomToken();
  const refreshTokenHash = hashToken(refreshToken);

  const expiresAt = new Date(Date.now() + env.jwt.refreshTtlDays * 24 * 60 * 60 * 1000);

  await RefreshToken.create({
    user_id: user.id,
    token_hash: refreshTokenHash,
    expires_at: expiresAt,
    revoked_at: null,
  });

  return {
    user: user.toSafeJSON(),
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_in: expiresIn,
    token_type: 'Bearer',
  };
}

async function register({ name, email, password }) {
  const existing = await User.findOne({ where: { email } });
  if (existing) {
    throw AppError.unprocessable('Email telah terdaftar.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    password: passwordHash,
    role: 'user',
    is_active: true,
  });

  return issueTokens(user);
}

async function login({ email, password, ip }) {
  const normalizedEmail = String(email).toLowerCase();
  const emailKey = `email:${normalizedEmail}`;
  const ipKey = `ip:${ip || 'unknown'}`;

  const emailFailures = getFailureRecord(emailKey).count;
  const ipFailures = getFailureRecord(ipKey).count;

  if (
    emailFailures >= env.rateLimit.loginFailureLimit ||
    ipFailures >= env.rateLimit.loginFailureLimit
  ) {
    throw AppError.tooManyRequests('Terlalu banyak percobaan login gagal. Coba lagi nanti.');
  }

  const user = await User.findOne({ where: { email: normalizedEmail } });
  const passwordOk = user ? await bcrypt.compare(password, user.password) : false;

  if (!user || !passwordOk || !user.is_active) {
    incrementFailure(emailKey);
    incrementFailure(ipKey);

    await auditService.writeLog({
      actorId: user ? user.id : null,
      action: 'login.failed',
      targetType: 'User',
      targetId: user ? user.id : 0,
      ip,
    });

    throw AppError.unauthorized('Email atau password salah.');
  }

  clearFailures(normalizedEmail, ip || 'unknown');
  return issueTokens(user);
}

/**
 * Rotasi refresh token: token lama dicabut, pasangan token baru diterbitkan.
 */
async function refresh(plainRefreshToken) {
  const tokenHash = hashToken(plainRefreshToken);
  const record = await RefreshToken.findOne({
    where: { token_hash: tokenHash },
    include: [{ model: User, as: 'user' }],
  });

  if (!record || !record.isValid()) {
    throw AppError.unauthorized('Refresh token tidak valid atau telah dicabut.');
  }

  if (!record.user || !record.user.is_active) {
    throw AppError.unauthorized('Akun pengguna tidak aktif.');
  }

  await record.update({ revoked_at: new Date() });
  return issueTokens(record.user);
}

/**
 * Logout: masukkan access token ke blacklist dan cabut seluruh refresh token milik user.
 */
async function logout(user, accessToken) {
  if (accessToken) {
    blacklistAccessToken(accessToken);
  }

  await RefreshToken.update(
    { revoked_at: new Date() },
    { where: { user_id: user.id, revoked_at: null } }
  );
}

module.exports = {
  register,
  login,
  refresh,
  logout,
};
