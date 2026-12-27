module.exports = (sequelize, DataTypes) => {
  const Source = sequelize.define(
    'Source',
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
      type: {
        type: DataTypes.ENUM('file', 'link'),
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      original_name: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      storage_path: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      source_url: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      sheet_gid: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      file_content: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      columns: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      row_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      status: {
        type: DataTypes.ENUM('new', 'ready', 'failed'),
        allowNull: false,
        defaultValue: 'new',
      },
    },
    {
      tableName: 'sources',
      underscored: true,
      timestamps: true,
    }
  );

  Source.associate = (models) => {
    Source.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
    Source.hasMany(models.Analysis, { foreignKey: 'source_id', as: 'analyses', onDelete: 'SET NULL' });
  };

  Source.prototype.toSafeJSON = function toSafeJSON() {
    const data = {
      id: this.id,
      user_id: this.user_id,
      type: this.type,
      name: this.name,
      original_name: this.original_name,
      source_url: this.source_url,
      sheet_gid: this.sheet_gid,
      columns: this.columns || [],
      row_count: this.row_count,
      status: this.status,
      created_at: this.createdAt,
      updated_at: this.updatedAt,
    };

    if (this.user) {
      data.user = { id: this.user.id, name: this.user.name, email: this.user.email };
    }

    return data;
  };

  return Source;
};
