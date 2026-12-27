module.exports = (sequelize, DataTypes) => {
  const Report = sequelize.define(
    'Report',
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      analysis_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        unique: true,
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      title: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      summary: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      duplicate_group_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      affected_row_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      ai_model: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      tableName: 'reports',
      underscored: true,
      timestamps: true,
    }
  );

  Report.associate = (models) => {
    Report.belongsTo(models.Analysis, { foreignKey: 'analysis_id', as: 'analysis' });
    Report.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
    Report.hasMany(models.ReportGroup, { foreignKey: 'report_id', as: 'groups', onDelete: 'CASCADE' });
    Report.hasMany(models.Share, { foreignKey: 'report_id', as: 'shares', onDelete: 'CASCADE' });
  };

  Report.prototype.toSafeJSON = function toSafeJSON() {
    const data = {
      id: this.id,
      analysis_id: this.analysis_id,
      user_id: this.user_id,
      title: this.title,
      notes: this.notes,
      summary: this.summary,
      duplicate_group_count: this.duplicate_group_count,
      affected_row_count: this.affected_row_count,
      ai_model: this.ai_model,
      created_at: this.createdAt,
      updated_at: this.updatedAt,
    };

    if (this.user) {
      data.user = { id: this.user.id, name: this.user.name, email: this.user.email };
    }
    if (this.groups) {
      data.groups = this.groups.map((g) => (g.toSafeJSON ? g.toSafeJSON() : g));
    }

    return data;
  };

  return Report;
};
