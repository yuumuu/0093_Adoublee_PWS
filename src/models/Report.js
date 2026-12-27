const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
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

    if (this.groups) {
      data.groups = this.groups.map((g) => (g.toSafeJSON ? g.toSafeJSON() : g));
    }

    return data;
  };

  return Report;
};
