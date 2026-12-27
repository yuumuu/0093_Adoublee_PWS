const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const { requireString, requireEmail, requirePassword } = require('../utils/validators');
const authService = require('../services/auth.service');

const register = asyncHandler(async (req, res) => {
  const name = requireString(req.body.name, 'name');
  const email = requireEmail(req.body.email, 'email');
  const password = requirePassword(req.body.password, 'password', 8);

  if (req.body.password_confirmation !== undefined && req.body.password_confirmation !== password) {
    throw AppError.unprocessable('Konfirmasi password tidak cocok.');
  }

  const result = await authService.register({ name, email, password });
  return res.status(201).json(result);
});

const login = asyncHandler(async (req, res) => {
  const email = requireEmail(req.body.email, 'email');
  const password = requireString(req.body.password, 'password', { min: 1, max: 255 });

  const result = await authService.login({ email, password, ip: req.ip });
  return res.status(200).json(result);
});

const refresh = asyncHandler(async (req, res) => {
  const refreshToken = requireString(req.body.refresh_token, 'refresh_token', { min: 10, max: 255 });

  const result = await authService.refresh(refreshToken);
  return res.status(200).json(result);
});

const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.user, req.accessToken);
  return res.status(204).send();
});

module.exports = {
  register,
  login,
  refresh,
  logout,
};
