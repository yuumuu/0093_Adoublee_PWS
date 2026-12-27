const env = require('./src/config/env');
const { connectDatabase } = require('./src/config/database');
const app = require('./src/app');

async function startServer() {
  try {
    await connectDatabase();
    console.log(`[DB] Terhubung ke database (${env.db.dialect}).`);

    app.listen(env.port, () => {
      console.log(`[SERVER] Adoublee API berjalan di ${env.appUrl}`);
      console.log(`[DOCS]   Swagger UI tersedia di ${env.appUrl}/api-docs`);
    });
  } catch (err) {
    console.error('[SERVER] Gagal menjalankan server:', err);
    process.exit(1);
  }
}

startServer();
