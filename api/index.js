// Entry point untuk deployment Vercel Serverless (@vercel/node).
// Vercel otomatis menjalankan instance Express yang diekspor dari file ini.
const app = require('../src/app');

module.exports = app;
