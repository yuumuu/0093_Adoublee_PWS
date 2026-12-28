const { sequelize } = require('../models');

async function syncDatabase() {
  try {
    await sequelize.authenticate();
    console.log('[SYNC] Koneksi database berhasil.');

    await sequelize.sync({ alter: false });
    console.log('[SYNC] Seluruh tabel Sequelize berhasil disinkronkan.');
  } catch (err) {
    console.error('[SYNC] Gagal sinkronisasi database:', err);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

syncDatabase();
