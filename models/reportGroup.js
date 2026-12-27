module.exports = (sequelize, DataTypes) => {
  const ReportGroup = sequelize.define(
    'ReportGroup',
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      report_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      key_value: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      row_numbers: {
        type: DataTypes.JSON,
        allowNull: false,
      },
      row_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
    },
    {
      tableName: 'report_groups',
      underscored: true,
      timestamps: true,
    }
  );

  ReportGroup.associate = (models) => {
    ReportGroup.belongsTo(models.Report, { foreignKey: 'report_id', as: 'report' });
  };

  ReportGroup.prototype.toSafeJSON = function toSafeJSON() {
    return {
      id: this.id,
      report_id: this.report_id,
      key_value: this.key_value,
      row_numbers: this.row_numbers || [],
      row_count: this.row_count,
      created_at: this.createdAt,
    };
  };

  return ReportGroup;
};
