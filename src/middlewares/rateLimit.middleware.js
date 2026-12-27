const rateLimit = require('express-rate-limit');
const env = require('../config/env');

function createProblemRateLimitHandler(detail) {
  return (req, res) => {
    res
      .status(429)
      .set('Content-Type', 'application/problem+json')
      .json({
        type: 'about:blank',
        title: 'Too Many Requests',
        status: 429,
        detail,
        instance: req.originalUrl,
      });
  };
}

// Batas 20 percobaan endpoint login per menit per IP.
const loginRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.isTest ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createProblemRateLimitHandler('Terlalu banyak permintaan login. Coba lagi sebentar.'),
});

// Batas akses publik tautan berbagi per menit per IP.
const publicShareRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.isTest ? 1000 : env.rateLimit.publicSharePerMinute,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createProblemRateLimitHandler('Terlalu banyak akses ke tautan berbagi. Coba lagi nanti.'),
});

module.exports = {
  loginRateLimiter,
  publicShareRateLimiter,
};
