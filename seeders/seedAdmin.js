const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { sequelize, User } = require('../models');

async function seedAdmin() {
  try {
    await sequelize.authenticate();
    await sequelize.sync();

    const passwordHash = await bcrypt.hash(env.admin.password, 10);

    const [admin, created] = await User.findOrCreate({
      where: { email: env.admin.email.toLowerCase() },
      defaults: {
        name: env.admin.name,
        email: env.admin.email.toLowerCase(),
        password: passwordHash,
        role: 'admin',
        is_active: true,
      },
    });

    if (!created) {
      await admin.update({
        name: env.admin.name,
        password: passwordHash,
        role: 'admin',
        is_active: true,
      });
      console.log(`[SEED] Akun admin diperbarui: ${admin.email}`);
    } else {
      console.log(`[SEED] Akun admin baru dibuat: ${admin.email}`);
    }
  } catch (err) {
    console.error('[SEED] Gagal menjalankan seeder admin:', err);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedAdmin();
