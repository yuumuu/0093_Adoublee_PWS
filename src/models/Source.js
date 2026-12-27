const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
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
      // Fallback base64 bila berjalan di lingkungan serverless (Vercel) tanpa Supabase Storage.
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

  // Sembunyikan storage_path dan file_content dari response API publik.
  Source.prototype.toSafeJSON = function toSafeJSON() {
    return {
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
  };

  return Source;
};
