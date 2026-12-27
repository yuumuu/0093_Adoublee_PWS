module.exports = (sequelize, DataTypes) => {
  const Share = sequelize.define(
    'Share',
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      report_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      token_hash: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      expires_at: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      revoked_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'shares',
      underscored: true,
      timestamps: true,
    }
  );

  Share.associate = (models) => {
    Share.belongsTo(models.Report, { foreignKey: 'report_id', as: 'report' });
    Share.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
  };

  Share.prototype.isActive = function isActive() {
    return !this.revoked_at && new Date(this.expires_at) > new Date();
  };

  Share.prototype.toSafeJSON = function toSafeJSON() {
    const data = {
      id: this.id,
      user_id: this.user_id,
      report_id: this.report_id,
      expires_at: this.expires_at,
      revoked_at: this.revoked_at,
      is_active: this.isActive(),
      created_at: this.createdAt,
      updated_at: this.updatedAt,
    };

    if (this.user) {
      data.user = { id: this.user.id, name: this.user.name, email: this.user.email };
    }
    if (this.report) {
      data.report = {
        id: this.report.id,
        title: this.report.title,
        duplicate_group_count: this.report.duplicate_group_count,
      };
    }

    return data;
  };

  return Share;
};
