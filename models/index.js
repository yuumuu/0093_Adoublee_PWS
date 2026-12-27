'use strict';

const fs = require('fs');
const path = require('path');
const Sequelize = require('sequelize');
const env = require('../config/env');

const basename = path.basename(__filename);
// Saat DB_DIALECT=sqlite (mis. testing), gunakan profil config 'test'.
const configKey =
  env.db.dialect === 'sqlite'
    ? 'test'
    : env.nodeEnv === 'production'
      ? 'production'
      : 'development';
const config = require(path.join(__dirname, '/../config/config.js'))[configKey];

const db = {};

let sequelize;
if (config.use_env_variable) {
  sequelize = new Sequelize(process.env[config.use_env_variable], config);
} else if (config.dialect === 'sqlite') {
  sequelize = new Sequelize(config);
} else {
  sequelize = new Sequelize(config.database, config.username, config.password, config);
}

// Muat seluruh model di folder models/ secara otomatis (pola Sequelize CLI PWS).
fs.readdirSync(__dirname)
  .filter((file) => {
    return (
      file.indexOf('.') !== 0 &&
      file !== basename &&
      file.slice(-3) === '.js' &&
      file.indexOf('.test.js') === -1
    );
  })
  .forEach((file) => {
    const model = require(path.join(__dirname, file))(sequelize, Sequelize.DataTypes);
    db[model.name] = model;
  });

// Jalankan fungsi relasi (associate) untuk setiap model yang mendefinisikannya.
Object.keys(db).forEach((modelName) => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
