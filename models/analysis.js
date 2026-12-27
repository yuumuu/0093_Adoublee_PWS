module.exports = (sequelize, DataTypes) => {
  const Analysis = sequelize.define(
    'Analysis',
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
      source_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      config_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      label: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('queued', 'processing', 'done', 'failed'),
        allowNull: false,
        defaultValue: 'queued',
      },
      ai_consent_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      error_message: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      hidden_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      started_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      finished_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'analyses',
      underscored: true,
      timestamps: true,
    }
  );

  Analysis.associate = (models) => {
    Analysis.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
    Analysis.belongsTo(models.Source, { foreignKey: 'source_id', as: 'source' });
    Analysis.belongsTo(models.Config, { foreignKey: 'config_id', as: 'config' });
    Analysis.hasOne(models.Report, { foreignKey: 'analysis_id', as: 'report', onDelete: 'CASCADE' });
  };

  Analysis.prototype.toSafeJSON = function toSafeJSON() {
    const data = {
      id: this.id,
      user_id: this.user_id,
      source_id: this.source_id,
      config_id: this.config_id,
      label: this.label,
      status: this.status,
      ai_consent_at: this.ai_consent_at,
      error_message: this.error_message,
      started_at: this.started_at,
      finished_at: this.finished_at,
      created_at: this.createdAt,
      updated_at: this.updatedAt,
    };

    if (this.user) {
      data.user = { id: this.user.id, name: this.user.name, email: this.user.email };
    }
    if (this.source) {
      data.source = this.source.toSafeJSON ? this.source.toSafeJSON() : this.source;
    }
    if (this.config) {
      data.config = this.config.toSafeJSON ? this.config.toSafeJSON() : this.config;
    }
    if (this.report) {
      data.report_id = this.report.id;
    }

    return data;
  };

  return Analysis;
};
