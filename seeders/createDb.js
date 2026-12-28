const { Client } = require('pg');
const env = require('../config/env');

const VALID_DB_NAME = /^[a-zA-Z0-9_]+$/;

async function createDatabase() {
  if (env.db.dialect !== 'postgres') {
    console.log(`[DB] Dialect "${env.db.dialect}" tidak memerlukan pembuatan database PostgreSQL.`);
    return;
  }

  if (env.db.url) {
    console.log('[DB] DATABASE_URL / POSTGRES_URL terdeteksi (cloud/Supabase); melewati CREATE DATABASE.');
    return;
  }

  const dbName = env.db.name;
  if (!VALID_DB_NAME.test(dbName)) {
    throw new Error(`Nama database tidak valid: "${dbName}". Hanya huruf, angka, dan underscore yang diizinkan.`);
  }

  const clientConfig = {
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: 'postgres',
  };

  if (env.db.ssl) {
    clientConfig.ssl = {
      require: true,
      rejectUnauthorized: false,
    };
  }

  const client = new Client(clientConfig);

  try {
    await client.connect();
    const check = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);

    if (check.rowCount > 0) {
      console.log(`[DB] Database "${dbName}" sudah tersedia.`);
      return;
    }

    await client.query(`CREATE DATABASE "${dbName}"`);
    console.log(`[DB] Database "${dbName}" berhasil dibuat.`);
  } finally {
    await client.end().catch(() => {});
  }
}

createDatabase().catch((err) => {
  console.error('[DB] Gagal membuat database:', err.message);
  process.exitCode = 1;
});
