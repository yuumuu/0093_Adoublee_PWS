const env = require('./env');

// Konfigurasi standar Sequelize CLI (development / test / production)
// Mengikuti konvensi proyek PWS pertemuan-12 & pertemuan-13.
function buildPostgresBase() {
  const pgModule = require('pg');
  const base = {
    dialect: 'postgres',
    dialectModule: pgModule,
    logging: false,
    pool: {
      // Pool kecil ramah koneksi serverless (Vercel + Supabase pooler)
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  };

  if (env.db.ssl) {
    base.dialectOptions = {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    };
  }

  return base;
}

const development =
  env.db.dialect === 'sqlite'
    ? {
        dialect: 'sqlite',
        storage: env.db.sqliteStorage,
        logging: false,
      }
    : env.db.urlEnvVar
      ? {
          use_env_variable: env.db.urlEnvVar,
          ...buildPostgresBase(),
        }
      : {
          username: env.db.user,
          password: env.db.password,
          database: env.db.name,
          host: env.db.host,
          port: env.db.port,
          ...buildPostgresBase(),
        };

const test = {
  dialect: 'sqlite',
  storage: env.db.sqliteStorage || ':memory:',
  logging: false,
};

const production = env.db.urlEnvVar
  ? {
      use_env_variable: env.db.urlEnvVar,
      ...buildPostgresBase(),
      dialectOptions: {
        ssl: {
          require: true,
          rejectUnauthorized: false,
        },
      },
    }
  : {
      username: env.db.user,
      password: env.db.password,
      database: env.db.name,
      host: env.db.host,
      port: env.db.port,
      ...buildPostgresBase(),
    };

module.exports = { development, test, production };
