module.exports = (sequelize, DataTypes) => {
  const Config = sequelize.define(
    'Config',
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
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      key_columns: {
        type: DataTypes.JSON,
        allowNull: false,
      },
      normalize_case: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      normalize_trim: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      tableName: 'configs',
      underscored: true,
      timestamps: true,
    }
  );

  Config.associate = (models) => {
    Config.belongsTo(models.User, { foreignKey: 'user_id', as: 'user' });
    Config.hasMany(models.Analysis, { foreignKey: 'config_id', as: 'analyses', onDelete: 'SET NULL' });
  };

  Config.prototype.toSafeJSON = function toSafeJSON() {
    const data = {
      id: this.id,
      user_id: this.user_id,
      name: this.name,
      key_columns: this.key_columns || [],
      normalize_case: Boolean(this.normalize_case),
      normalize_trim: Boolean(this.normalize_trim),
      created_at: this.createdAt,
      updated_at: this.updatedAt,
    };

    if (this.user) {
      data.user = { id: this.user.id, name: this.user.name, email: this.user.email };
    }

    return data;
  };

  return Config;
};
