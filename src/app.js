const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const { ensureDatabaseReady } = require('./config/database');
const { setupSwagger } = require('./config/swagger');
const apiV1Routes = require('./routes');
const { notFoundHandler, errorHandler } = require('./middlewares/error.middleware');

const app = express();

// Trust proxy diperlukan agar req.ip akurat di belakang Vercel / reverse proxy.
app.set('trust proxy', 1);

// Header keamanan HTTP. CSP dinonaktifkan hanya untuk /api-docs agar aset CDN Swagger bisa dimuat.
app.use((req, res, next) => {
  if (req.path.startsWith('/api-docs')) {
    return helmet({ contentSecurityPolicy: false })(req, res, next);
  }
  return helmet()(req, res, next);
});

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Root endpoint ramah pengguna saat membuka URL utama di browser.
app.get('/', (req, res) => {
  res.status(200).json({
    name: 'Adoublee REST API',
    version: '1.0.0',
    message: 'Selamat datang di Adoublee REST API (Express.js + PostgreSQL + Sequelize).',
    api_base: '/api/v1',
    docs: '/api-docs',
    openapi_json: '/api-docs.json',
  });
});

// Dokumentasi interaktif Swagger UI
setupSwagger(app);

// Pastikan database terkoneksi & tersinkronisasi (penting untuk cold-start Vercel).
app.use('/api/v1', async (req, res, next) => {
  try {
    if (!env.isTest) {
      await ensureDatabaseReady();
    }
    return next();
  } catch (err) {
    return next(err);
  }
});

// Seluruh route utama berada di bawah prefix /api/v1
app.use('/api/v1', apiV1Routes);

// Middleware 404 & global error handler (wajib paling akhir)
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
