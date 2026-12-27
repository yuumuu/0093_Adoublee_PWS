const { sequelize } = require('../config/database');

const User = require('./User')(sequelize);
const RefreshToken = require('./RefreshToken')(sequelize);
const Source = require('./Source')(sequelize);
const Config = require('./Config')(sequelize);
const Analysis = require('./Analysis')(sequelize);
const Report = require('./Report')(sequelize);
const ReportGroup = require('./ReportGroup')(sequelize);
const Share = require('./Share')(sequelize);
const AuditLog = require('./AuditLog')(sequelize);

// ================== RELASI ANTAR ENTITAS ==================

// User -> RefreshToken (One-to-Many)
User.hasMany(RefreshToken, { foreignKey: 'user_id', as: 'refreshTokens', onDelete: 'CASCADE' });
RefreshToken.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// User -> Source (One-to-Many)
User.hasMany(Source, { foreignKey: 'user_id', as: 'sources', onDelete: 'CASCADE' });
Source.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// User -> Config (One-to-Many)
User.hasMany(Config, { foreignKey: 'user_id', as: 'configs', onDelete: 'CASCADE' });
Config.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// User -> Analysis (One-to-Many)
User.hasMany(Analysis, { foreignKey: 'user_id', as: 'analyses', onDelete: 'CASCADE' });
Analysis.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// Source -> Analysis (One-to-Many, SET NULL jika source dihapus)
Source.hasMany(Analysis, { foreignKey: 'source_id', as: 'analyses', onDelete: 'SET NULL' });
Analysis.belongsTo(Source, { foreignKey: 'source_id', as: 'source' });

// Config -> Analysis (One-to-Many, SET NULL jika config dihapus)
Config.hasMany(Analysis, { foreignKey: 'config_id', as: 'analyses', onDelete: 'SET NULL' });
Analysis.belongsTo(Config, { foreignKey: 'config_id', as: 'config' });

// Analysis -> Report (One-to-One, CASCADE jika analysis dihapus)
Analysis.hasOne(Report, { foreignKey: 'analysis_id', as: 'report', onDelete: 'CASCADE' });
Report.belongsTo(Analysis, { foreignKey: 'analysis_id', as: 'analysis' });

// User -> Report (One-to-Many)
User.hasMany(Report, { foreignKey: 'user_id', as: 'reports', onDelete: 'CASCADE' });
Report.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// Report -> ReportGroup (One-to-Many, CASCADE jika report dihapus)
Report.hasMany(ReportGroup, { foreignKey: 'report_id', as: 'groups', onDelete: 'CASCADE' });
ReportGroup.belongsTo(Report, { foreignKey: 'report_id', as: 'report' });

// Report -> Share (One-to-Many, CASCADE jika report dihapus)
Report.hasMany(Share, { foreignKey: 'report_id', as: 'shares', onDelete: 'CASCADE' });
Share.belongsTo(Report, { foreignKey: 'report_id', as: 'report' });

// User -> Share (One-to-Many)
User.hasMany(Share, { foreignKey: 'user_id', as: 'shares', onDelete: 'CASCADE' });
Share.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// User -> AuditLog (One-to-Many, SET NULL jika user dihapus)
User.hasMany(AuditLog, { foreignKey: 'actor_id', as: 'auditLogs', onDelete: 'SET NULL' });
AuditLog.belongsTo(User, { foreignKey: 'actor_id', as: 'actor' });

module.exports = {
  sequelize,
  User,
  RefreshToken,
  Source,
  Config,
  Analysis,
  Report,
  ReportGroup,
  Share,
  AuditLog,
};
