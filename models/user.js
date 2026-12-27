module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    'User',
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      password: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      role: {
        type: DataTypes.ENUM('admin', 'user'),
        allowNull: false,
        defaultValue: 'user',
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      tableName: 'users',
      underscored: true,
      timestamps: true,
    }
  );

  User.associate = (models) => {
    User.hasMany(models.RefreshToken, { foreignKey: 'user_id', as: 'refreshTokens', onDelete: 'CASCADE' });
    User.hasMany(models.Source, { foreignKey: 'user_id', as: 'sources', onDelete: 'CASCADE' });
    User.hasMany(models.Config, { foreignKey: 'user_id', as: 'configs', onDelete: 'CASCADE' });
    User.hasMany(models.Analysis, { foreignKey: 'user_id', as: 'analyses', onDelete: 'CASCADE' });
    User.hasMany(models.Report, { foreignKey: 'user_id', as: 'reports', onDelete: 'CASCADE' });
    User.hasMany(models.Share, { foreignKey: 'user_id', as: 'shares', onDelete: 'CASCADE' });
    User.hasMany(models.AuditLog, { foreignKey: 'actor_id', as: 'auditLogs', onDelete: 'SET NULL' });
  };

  User.prototype.toSafeJSON = function toSafeJSON() {
    return {
      id: this.id,
      name: this.name,
      email: this.email,
      role: this.role,
      is_active: Boolean(this.is_active),
      created_at: this.createdAt,
      updated_at: this.updatedAt,
    };
  };

  return User;
};
