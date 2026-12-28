const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const connectDatabase = require('./config/db');
const { setupSwagger } = require('./config/swagger');
const apiRoutes = require('./routes/api');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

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

// Hindari 404 favicon bawaan browser tanpa membuat ikon asumsi.
app.get('/favicon.ico', (req, res) => res.status(204).end());

// Halaman Admin Panel ditaruh sebelum express.static agar /admin langsung 200 (tidak redirect 301 ke /admin/)
app.get(['/admin', '/admin/'], (req, res) => {
  return res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html'));
});

// Berkas statis frontend (landing page & Admin Panel ala PWS pertemuan-10)
app.use(express.static(path.join(__dirname, 'public')));

// Halaman utama: kirim JSON jika klien meminta JSON, selain itu sajikan landing page HTML.
app.get('/', (req, res) => {
  if (req.accepts(['html', 'json']) === 'json') {
    return res.status(200).json({
      name: 'Adoublee REST API',
      version: '1.0.0',
      stack: 'Express.js v5 + PostgreSQL + Sequelize',
      api_base: '/api/v1',
      docs: '/api-docs',
      admin: '/admin',
      openapi_json: '/api-docs.json',
    });
  }
  return res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Dokumentasi interaktif Swagger UI
setupSwagger(app);

// Lazy database initialization (pola PWS pertemuan-13, ramah cold-start Vercel Serverless).
let databaseReady = false;
let databasePromise = null;

app.use('/api/v1', async (req, res, next) => {
  try {
    if (!env.isTest && !databaseReady) {
      if (!databasePromise) {
        databasePromise = connectDatabase();
      }
      await databasePromise;
      databaseReady = true;
    }
    return next();
  } catch (err) {
    databasePromise = null;
    return next(err);
  }
});

// Seluruh endpoint REST API berada di bawah prefix /api/v1
app.use('/api/v1', apiRoutes);

// Middleware 404 & global error handler (wajib paling akhir)
app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  connectDatabase()
    .then(() => {
      databaseReady = true;
      app.listen(env.port, () => {
        console.log(`[SERVER] Adoublee API berjalan di ${env.appUrl}`);
        console.log(`[ADMIN]  Admin Panel tersedia di ${env.appUrl}/admin`);
        console.log(`[DOCS]   Swagger UI tersedia di ${env.appUrl}/api-docs`);
      });
    })
    .catch((err) => {
      console.error('[SERVER] Gagal menjalankan server:', err.message);
      process.exit(1);
    });
}

module.exports = app;
