const env = require('./env');
const db = require('../models');

// Mengikuti pola config/db.js dari PWS pertemuan-13 (aman untuk Vercel Serverless).
async function connectDatabase() {
  try {
    await db.sequelize.authenticate();
    console.log(`[DB] Terhubung ke database (${db.sequelize.getDialect()}).`);

    if (env.db.autoSync) {
      await db.sequelize.sync();
      console.log('[DB] Tabel Sequelize tersinkronisasi.');
    }
  } catch (err) {
    console.error('[DB] Koneksi database gagal:', err.message);
    throw err;
  }
}

module.exports = connectDatabase;
