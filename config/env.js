const path = require('path');
const dotenv = require('dotenv');

// Saat testing, environment biasanya sudah diatur langsung oleh test runner.
if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
}

function toInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function toBool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return String(value).toLowerCase() === 'true' || value === '1';
}

const port = toInt(process.env.PORT || process.env.APP_PORT, 3000);
const maxUploadSizeKb = toInt(process.env.MAX_UPLOAD_SIZE_KB, 10240);

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  isVercel: Boolean(process.env.VERCEL),
  port,
  appUrl: (process.env.APP_URL || `http://localhost:${port}`).replace(/\/+$/, ''),

  db: {
    dialect: (process.env.DB_DIALECT || 'postgres').toLowerCase(),
    // Mendukung alias POSTGRES_URL (konvensi PWS Vercel) maupun DATABASE_URL
    url: process.env.POSTGRES_URL || process.env.DATABASE_URL || '',
    urlEnvVar: process.env.POSTGRES_URL
      ? 'POSTGRES_URL'
      : process.env.DATABASE_URL
        ? 'DATABASE_URL'
        : null,
    host: process.env.DB_HOST || 'localhost',
    port: toInt(process.env.DB_PORT, 5432),
    // Mendukung alias DB_DATABASE (konvensi PWS pertemuan-12) maupun DB_NAME
    name: process.env.DB_DATABASE || process.env.DB_NAME || 'adoublee',
    // Mendukung alias DB_USERNAME (konvensi PWS pertemuan-12/13) maupun DB_USER
    user: process.env.DB_USERNAME || process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    ssl: toBool(process.env.DB_SSL, false),
    autoSync: toBool(process.env.DB_AUTO_SYNC, true),
    sqliteStorage: process.env.SQLITE_STORAGE || ':memory:',
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-only-jwt-secret-change-in-production',
    accessTtlMinutes: toInt(process.env.JWT_ACCESS_TTL_MINUTES, 15),
    refreshTtlDays: toInt(process.env.JWT_REFRESH_TTL_DAYS, 30),
  },

  rateLimit: {
    loginFailureLimit: toInt(process.env.LOGIN_FAILURE_LIMIT, 5),
    loginFailureDecayMinutes: toInt(process.env.LOGIN_FAILURE_DECAY_MINUTES, 15),
    publicSharePerMinute: toInt(process.env.PUBLIC_SHARE_RATE_LIMIT, 60),
  },

  ai: {
    provider: (process.env.AI_PROVIDER || 'fake').toLowerCase(),
    baseUrl: (process.env.AI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/+$/, ''),
    apiKey: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || 'gemini-2.5-flash',
    timeoutSeconds: toInt(process.env.AI_TIMEOUT_SECONDS, 30),
    requestsPerUserPerDay: toInt(process.env.AI_REQUESTS_PER_USER_PER_DAY, 20),
    sampleRows: toInt(process.env.AI_SAMPLE_ROWS, 20),
  },

  limits: {
    maxUploadSizeKb,
    maxUploadSizeBytes: maxUploadSizeKb * 1024,
    maxRows: toInt(process.env.MAX_ROWS, 10000),
    maxColumns: toInt(process.env.MAX_COLUMNS, 50),
    maxShareGroups: toInt(process.env.MAX_SHARE_GROUPS, 500),
  },

  supabase: {
    url: (process.env.SUPABASE_URL || '').replace(/\/+$/, ''),
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    storageBucket: process.env.SUPABASE_STORAGE_BUCKET || 'sources',
  },

  admin: {
    name: process.env.ADMIN_NAME || 'Administrator',
    email: process.env.ADMIN_EMAIL || 'admin@adoublee.test',
    password: process.env.ADMIN_PASSWORD || 'password',
  },
};

module.exports = env;
