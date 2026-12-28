const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const {
  sequelize,
  User,
  RefreshToken,
  Source,
  Config,
  Analysis,
  Report,
  ReportGroup,
  Share,
  AuditLog,
} = require('../models');

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function toBase64(text) {
  return Buffer.from(text, 'utf8').toString('base64');
}

async function seedDummy() {
  try {
    await sequelize.authenticate();
    await sequelize.sync();

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    // ================== 1. USERS (4 baris) ==================
    const adminPasswordHash = await bcrypt.hash(env.admin.password, 10);
    const demoPasswordHash = await bcrypt.hash('password123', 10);

    const userSpecs = [
      {
        email: env.admin.email.toLowerCase(),
        name: env.admin.name,
        password: adminPasswordHash,
        role: 'admin',
        is_active: true,
      },
      {
        email: 'rina.kusuma@kampus.ac.id',
        name: 'Rina Kusuma',
        password: demoPasswordHash,
        role: 'user',
        is_active: true,
      },
      {
        email: 'dimas.pratama@kampus.ac.id',
        name: 'Dimas Pratama',
        password: demoPasswordHash,
        role: 'user',
        is_active: true,
      },
      {
        email: 'sari.wulandari@kampus.ac.id',
        name: 'Sari Wulandari',
        password: demoPasswordHash,
        role: 'user',
        is_active: false,
      },
    ];

    const users = {};
    for (const spec of userSpecs) {
      const [user] = await User.findOrCreate({
        where: { email: spec.email },
        defaults: spec,
      });
      users[spec.email] = user;
    }

    const admin = users[env.admin.email.toLowerCase()];
    const rina = users['rina.kusuma@kampus.ac.id'];
    const dimas = users['dimas.pratama@kampus.ac.id'];
    const sari = users['sari.wulandari@kampus.ac.id'];

    // ================== 2. REFRESH TOKENS (4 baris) ==================
    const refreshSpecs = [
      {
        user_id: admin.id,
        token_hash: sha256('demo-rt-1'),
        expires_at: new Date(now + 30 * dayMs),
        revoked_at: null,
      },
      {
        user_id: rina.id,
        token_hash: sha256('demo-rt-2'),
        expires_at: new Date(now + 30 * dayMs),
        revoked_at: null,
      },
      {
        user_id: dimas.id,
        token_hash: sha256('demo-rt-3'),
        expires_at: new Date(now + 15 * dayMs),
        revoked_at: null,
      },
      {
        user_id: sari.id,
        token_hash: sha256('demo-rt-4'),
        expires_at: new Date(now + 7 * dayMs),
        revoked_at: new Date(now - 2 * dayMs),
      },
    ];

    for (const spec of refreshSpecs) {
      await RefreshToken.findOrCreate({
        where: { token_hash: spec.token_hash },
        defaults: spec,
      });
    }

    // ================== 3. SOURCES (4 baris) ==================
    const csvMahasiswa = [
      'nim,nama,email',
      '23001,Budi Santoso,Budi.Santoso@kampus.ac.id',
      '23002,Ani Rahma,ani.rahma@kampus.ac.id',
      '23003,Budi S.,  budi.santoso@kampus.ac.id  ',
      '23004,Fajar Nugroho,fajar.n@kampus.ac.id',
      '23005,Ani R.,ANI.RAHMA@kampus.ac.id',
      '23006,Dewi Lestari,dewi.l@kampus.ac.id',
      '23007,Budi Santoso,budi.santoso@kampus.ac.id',
      '23008,Taufik Hidayat,taufik@kampus.ac.id',
    ].join('\n');

    const csvSeminar = [
      'kode,nama,no_hp',
      'S01,Raka Wijaya,081234567890',
      'S02,Nadia Putri,085611223344',
      'S03,Raka W., 081234567890 ',
      'S04,Gilang Ramadhan,081399887766',
      'S05,Nadia P.,085611223344',
      'S06,Putri Amelia,082144556677',
      'S07,Hendra Saputra,081234567890',
    ].join('\n');

    const csvInventaris = [
      'id,sku,lokasi',
      '1,SKU-LAPTOP-01,Gudang A',
      '2,sku-laptop-01,Gudang B',
      '3,SKU-MOUSE-02,Gudang A',
      '4,SKU-MONITOR-03,Gudang C',
      '5, SKU-LAPTOP-01 ,Gudang A',
      '6,SKU-KEYBOARD-04,Gudang B',
    ].join('\n');

    const csvAdminAudit = [
      'id,nama,email',
      '1,Tim Operasional,operasional@adoublee.test',
      '2,Admin Utama,admin@adoublee.test',
      '3,Support Desk,support@adoublee.test',
      '4,Tim Ops,  OPERASIONAL@adoublee.test  ',
      '5,Finance,finance@adoublee.test',
      '6,QA Engineer,qa@adoublee.test',
    ].join('\n');

    const sourceSpecs = [
      {
        user_id: rina.id,
        type: 'file',
        name: 'data-mahasiswa-2026',
        original_name: 'data-mahasiswa-2026.csv',
        storage_path: null,
        file_content: toBase64(csvMahasiswa),
        source_url: null,
        sheet_gid: null,
        columns: ['nim', 'nama', 'email'],
        row_count: 8,
        status: 'ready',
      },
      {
        user_id: rina.id,
        type: 'file',
        name: 'daftar-peserta-seminar',
        original_name: 'daftar-peserta-seminar.csv',
        storage_path: null,
        file_content: toBase64(csvSeminar),
        source_url: null,
        sheet_gid: null,
        columns: ['kode', 'nama', 'no_hp'],
        row_count: 7,
        status: 'ready',
      },
      {
        user_id: dimas.id,
        type: 'file',
        name: 'inventaris-gudang-q4',
        original_name: 'inventaris-gudang-q4.csv',
        storage_path: null,
        file_content: toBase64(csvInventaris),
        source_url: null,
        sheet_gid: null,
        columns: ['id', 'sku', 'lokasi'],
        row_count: 6,
        status: 'ready',
      },
      {
        user_id: dimas.id,
        type: 'link',
        name: 'rekap-pendaftar-sheets',
        original_name: null,
        storage_path: null,
        file_content: null,
        source_url: 'https://docs.google.com/spreadsheets/d/1DemoAdoubleeSheet2026/edit#gid=0',
        sheet_gid: '0',
        columns: ['nim', 'nama', 'email'],
        row_count: 12,
        status: 'ready',
      },
      {
        user_id: admin.id,
        type: 'file',
        name: 'data-audit-pengguna-admin',
        original_name: 'data-audit-pengguna-admin.csv',
        storage_path: null,
        file_content: toBase64(csvAdminAudit),
        source_url: null,
        sheet_gid: null,
        columns: ['id', 'nama', 'email'],
        row_count: 6,
        status: 'ready',
      },
    ];

    const sources = {};
    for (const spec of sourceSpecs) {
      const [source] = await Source.findOrCreate({
        where: { name: spec.name, user_id: spec.user_id },
        defaults: spec,
      });
      sources[spec.name] = source;
    }

    // ================== 4. CONFIGS (4 baris) ==================
    const configSpecs = [
      {
        user_id: rina.id,
        name: 'Cek Email Mahasiswa',
        key_columns: ['email'],
        normalize_case: true,
        normalize_trim: true,
      },
      {
        user_id: rina.id,
        name: 'Cek Nomor HP Peserta',
        key_columns: ['no_hp'],
        normalize_case: false,
        normalize_trim: true,
      },
      {
        user_id: dimas.id,
        name: 'Cek SKU Inventaris',
        key_columns: ['sku'],
        normalize_case: true,
        normalize_trim: true,
      },
      {
        user_id: dimas.id,
        name: 'Cek Kolom Tidak Ada',
        key_columns: ['kolom_tidak_ada'],
        normalize_case: true,
        normalize_trim: true,
      },
      {
        user_id: admin.id,
        name: 'Cek Email Audit Admin',
        key_columns: ['email'],
        normalize_case: true,
        normalize_trim: true,
      },
    ];

    const configs = {};
    for (const spec of configSpecs) {
      const [config] = await Config.findOrCreate({
        where: { name: spec.name, user_id: spec.user_id },
        defaults: spec,
      });
      configs[spec.name] = config;
    }

    // ================== 5. ANALYSES (4 baris: 3 done + 1 failed) ==================
    const analysisSpecs = [
      {
        user_id: rina.id,
        source_id: sources['data-mahasiswa-2026'].id,
        config_id: configs['Cek Email Mahasiswa'].id,
        label: 'Audit Email Mahasiswa Angkatan 2026',
        status: 'done',
        ai_consent_at: new Date(now - 3 * dayMs),
        error_message: null,
        hidden_at: null,
        started_at: new Date(now - 3 * dayMs),
        finished_at: new Date(now - 3 * dayMs + 4000),
      },
      {
        user_id: rina.id,
        source_id: sources['daftar-peserta-seminar'].id,
        config_id: configs['Cek Nomor HP Peserta'].id,
        label: 'Deteksi Peserta Ganda Seminar Web',
        status: 'done',
        ai_consent_at: new Date(now - 2 * dayMs),
        error_message: null,
        hidden_at: null,
        started_at: new Date(now - 2 * dayMs),
        finished_at: new Date(now - 2 * dayMs + 3500),
      },
      {
        user_id: dimas.id,
        source_id: sources['inventaris-gudang-q4'].id,
        config_id: configs['Cek SKU Inventaris'].id,
        label: 'Rekonsiliasi SKU Gudang Q4',
        status: 'done',
        ai_consent_at: new Date(now - 1 * dayMs),
        error_message: null,
        hidden_at: null,
        started_at: new Date(now - 1 * dayMs),
        finished_at: new Date(now - 1 * dayMs + 2800),
      },
      {
        user_id: dimas.id,
        source_id: sources['inventaris-gudang-q4'].id,
        config_id: configs['Cek Kolom Tidak Ada'].id,
        label: 'Uji Kolom Kunci Invalid (Demo Retry)',
        status: 'failed',
        ai_consent_at: null,
        error_message: 'Kolom kunci tidak ditemukan pada sumber: kolom_tidak_ada',
        hidden_at: null,
        started_at: new Date(now - 5 * 60 * 60 * 1000),
        finished_at: new Date(now - 5 * 60 * 60 * 1000 + 500),
      },
      {
        user_id: admin.id,
        source_id: sources['data-audit-pengguna-admin'].id,
        config_id: configs['Cek Email Audit Admin'].id,
        label: 'Audit Duplikasi Akun Internal Admin',
        status: 'done',
        ai_consent_at: new Date(now - 4 * 60 * 60 * 1000),
        error_message: null,
        hidden_at: null,
        started_at: new Date(now - 4 * 60 * 60 * 1000),
        finished_at: new Date(now - 4 * 60 * 60 * 1000 + 2100),
      },
    ];

    const analyses = {};
    for (const spec of analysisSpecs) {
      const [analysis] = await Analysis.findOrCreate({
        where: { label: spec.label, user_id: spec.user_id },
        defaults: spec,
      });
      analyses[spec.label] = analysis;
    }

    // ================== 6. REPORTS (3 baris) ==================
    const reportSpecs = [
      {
        analysis_id: analyses['Audit Email Mahasiswa Angkatan 2026'].id,
        user_id: rina.id,
        title: 'Audit Email Mahasiswa Angkatan 2026',
        notes: 'Periksa baris 1, 3, dan 7 untuk digabungkan sebelum impor KRS.',
        summary: 'Ditemukan 2 kelompok duplikasi email yang melibatkan 5 baris data mahasiswa.',
        duplicate_group_count: 2,
        affected_row_count: 5,
        ai_model: 'fake-ai-model',
      },
      {
        analysis_id: analyses['Deteksi Peserta Ganda Seminar Web'].id,
        user_id: rina.id,
        title: 'Deteksi Peserta Ganda Seminar Web',
        notes: 'Dua nomor HP mendaftar lebih dari satu kali pada formulir seminar.',
        summary: 'Ditemukan 2 kelompok duplikasi nomor HP yang melibatkan 5 baris pendaftar.',
        duplicate_group_count: 2,
        affected_row_count: 5,
        ai_model: 'fake-ai-model',
      },
      {
        analysis_id: analyses['Rekonsiliasi SKU Gudang Q4'].id,
        user_id: dimas.id,
        title: 'Rekonsiliasi SKU Gudang Q4',
        notes: 'SKU laptop muncul di Gudang A dan B dengan perbedaan huruf besar/spasi.',
        summary: 'Ditemukan 1 kelompok duplikasi SKU yang melibatkan 3 baris inventaris.',
        duplicate_group_count: 1,
        affected_row_count: 3,
        ai_model: 'fake-ai-model',
      },
      {
        analysis_id: analyses['Audit Duplikasi Akun Internal Admin'].id,
        user_id: admin.id,
        title: 'Audit Duplikasi Akun Internal Admin',
        notes: 'Email operasional muncul ganda pada data akun internal.',
        summary: 'Ditemukan 1 kelompok duplikasi email yang melibatkan 2 baris akun internal.',
        duplicate_group_count: 1,
        affected_row_count: 2,
        ai_model: 'fake-ai-model',
      },
    ];

    const reports = {};
    for (const spec of reportSpecs) {
      const [report] = await Report.findOrCreate({
        where: { analysis_id: spec.analysis_id },
        defaults: spec,
      });
      reports[spec.title] = report;
    }

    // ================== 7. REPORT GROUPS (5 baris) ==================
    const groupSpecs = [
      {
        report_id: reports['Audit Email Mahasiswa Angkatan 2026'].id,
        key_value: 'Budi.Santoso@kampus.ac.id',
        row_numbers: [1, 3, 7],
        row_count: 3,
      },
      {
        report_id: reports['Audit Email Mahasiswa Angkatan 2026'].id,
        key_value: 'ani.rahma@kampus.ac.id',
        row_numbers: [2, 5],
        row_count: 2,
      },
      {
        report_id: reports['Deteksi Peserta Ganda Seminar Web'].id,
        key_value: '081234567890',
        row_numbers: [1, 3, 7],
        row_count: 3,
      },
      {
        report_id: reports['Deteksi Peserta Ganda Seminar Web'].id,
        key_value: '085611223344',
        row_numbers: [2, 5],
        row_count: 2,
      },
      {
        report_id: reports['Rekonsiliasi SKU Gudang Q4'].id,
        key_value: 'SKU-LAPTOP-01',
        row_numbers: [1, 2, 5],
        row_count: 3,
      },
      {
        report_id: reports['Audit Duplikasi Akun Internal Admin'].id,
        key_value: 'operasional@adoublee.test',
        row_numbers: [1, 4],
        row_count: 2,
      },
    ];

    for (const spec of groupSpecs) {
      await ReportGroup.findOrCreate({
        where: { report_id: spec.report_id, key_value: spec.key_value },
        defaults: spec,
      });
    }

    // ================== 8. SHARES (4 baris: 2 aktif, 1 expired, 1 revoked) ==================
    const shareSpecs = [
      {
        user_id: rina.id,
        report_id: reports['Audit Email Mahasiswa Angkatan 2026'].id,
        token_hash: sha256('demo-share-mahasiswa-2026'),
        expires_at: new Date(now + 30 * dayMs),
        revoked_at: null,
      },
      {
        user_id: rina.id,
        report_id: reports['Deteksi Peserta Ganda Seminar Web'].id,
        token_hash: sha256('demo-share-seminar-2026'),
        expires_at: new Date(now + 7 * dayMs),
        revoked_at: null,
      },
      {
        user_id: dimas.id,
        report_id: reports['Rekonsiliasi SKU Gudang Q4'].id,
        token_hash: sha256('demo-share-expired-2026'),
        expires_at: new Date(now - 1 * dayMs),
        revoked_at: null,
      },
      {
        user_id: dimas.id,
        report_id: reports['Rekonsiliasi SKU Gudang Q4'].id,
        token_hash: sha256('demo-share-revoked-2026'),
        expires_at: new Date(now + 7 * dayMs),
        revoked_at: new Date(now - 12 * 60 * 60 * 1000),
      },
      {
        user_id: admin.id,
        report_id: reports['Audit Duplikasi Akun Internal Admin'].id,
        token_hash: sha256('demo-share-admin-2026'),
        expires_at: new Date(now + 30 * dayMs),
        revoked_at: null,
      },
    ];

    for (const spec of shareSpecs) {
      await Share.findOrCreate({
        where: { token_hash: spec.token_hash },
        defaults: spec,
      });
    }

    // ================== 9. AUDIT LOGS (5 baris idempoten) ==================
    const existingDemoLogs = await AuditLog.count({
      where: { ip: '127.0.0.10' },
    });

    if (existingDemoLogs === 0) {
      await AuditLog.bulkCreate([
        {
          actor_id: rina.id,
          action: 'source.created',
          target_type: 'Source',
          target_id: sources['data-mahasiswa-2026'].id,
          ip: '127.0.0.10',
        },
        {
          actor_id: rina.id,
          action: 'analysis.created',
          target_type: 'Analysis',
          target_id: analyses['Audit Email Mahasiswa Angkatan 2026'].id,
          ip: '127.0.0.10',
        },
        {
          actor_id: rina.id,
          action: 'share.created',
          target_type: 'Share',
          target_id: reports['Audit Email Mahasiswa Angkatan 2026'].id,
          ip: '127.0.0.10',
        },
        {
          actor_id: sari.id,
          action: 'login.failed',
          target_type: 'User',
          target_id: sari.id,
          ip: '127.0.0.10',
        },
        {
          actor_id: admin.id,
          action: 'admin.user.toggle_active',
          target_type: 'User',
          target_id: sari.id,
          ip: '127.0.0.10',
        },
      ]);
    }

    const summary = {
      users: await User.count(),
      refresh_tokens: await RefreshToken.count(),
      sources: await Source.count(),
      configs: await Config.count(),
      analyses: await Analysis.count(),
      reports: await Report.count(),
      report_groups: await ReportGroup.count(),
      shares: await Share.count(),
      audit_logs: await AuditLog.count(),
    };

    console.log('[SEED DUMMY] Selesai. Ringkasan jumlah baris:');
    console.table(summary);
    console.log('[DEMO SHARE] /api/v1/public/shares/demo-share-mahasiswa-2026');
    console.log('[DEMO SHARE ADMIN] /api/v1/public/shares/demo-share-admin-2026');
    console.log('[DEMO USER]  rina.kusuma@kampus.ac.id / password123');
    console.log(`[DEMO ADMIN] ${env.admin.email} / (sesuai ADMIN_PASSWORD di .env)`);
  } catch (err) {
    console.error('[SEED DUMMY] Gagal:', err);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedDummy();
