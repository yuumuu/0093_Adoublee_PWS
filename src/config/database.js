const { Sequelize } = require('sequelize');
const env = require('./env');

// Membuat instance Sequelize sesuai dialect di environment (postgres / sqlite).
function createSequelizeInstance() {
  if (env.db.dialect === 'sqlite') {
    return new Sequelize({
      dialect: 'sqlite',
      storage: env.db.sqliteStorage,
      logging: false,
    });
  }

  // Sertakan dialectModule secara eksplisit agar bundler Vercel tidak kehilangan modul 'pg'.
  const pgModule = require('pg');
  const commonOptions = {
    dialect: 'postgres',
    dialectModule: pgModule,
    logging: env.nodeEnv === 'development' ? false : false,
    pool: {
      // Pool kecil agar ramah pada koneksi serverless (Vercel + Supabase pooler).
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  };

  if (env.db.ssl) {
    commonOptions.dialectOptions = {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    };
  }

  if (env.db.url) {
    return new Sequelize(env.db.url, commonOptions);
  }

  return new Sequelize(env.db.name, env.db.user, env.db.password, {
    ...commonOptions,
    host: env.db.host,
    port: env.db.port,
  });
}

const sequelize = createSequelizeInstance();

// Cache promise koneksi agar cold-start serverless tidak mengulang authenticate/sync berkali-kali.
let readyPromise = null;

async function connectDatabase() {
  await sequelize.authenticate();

  if (env.db.autoSync) {
    await sequelize.sync();
  }
}

async function ensureDatabaseReady() {
  if (!readyPromise) {
    readyPromise = connectDatabase().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

module.exports = {
  sequelize,
  connectDatabase,
  ensureDatabaseReady,
};
