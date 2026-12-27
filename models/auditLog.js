module.exports = (sequelize, DataTypes) => {
  const AuditLog = sequelize.define(
    'AuditLog',
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      actor_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      action: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      target_type: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      target_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      ip: {
        type: DataTypes.STRING(45),
        allowNull: true,
      },
    },
    {
      tableName: 'audit_logs',
      underscored: true,
      timestamps: true,
      updatedAt: false,
    }
  );

  AuditLog.associate = (models) => {
    AuditLog.belongsTo(models.User, { foreignKey: 'actor_id', as: 'actor' });
  };

  AuditLog.prototype.toSafeJSON = function toSafeJSON() {
    return {
      id: this.id,
      actor_id: this.actor_id,
      action: this.action,
      target_type: this.target_type,
      target_id: this.target_id,
      ip: this.ip,
      created_at: this.createdAt,
      actor: this.actor ? this.actor.toSafeJSON() : undefined,
    };
  };

  return AuditLog;
};
