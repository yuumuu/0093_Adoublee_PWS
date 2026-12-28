# Adoublee REST API (Express.js v5 + PostgreSQL + Sequelize)

Hasil *rewrite* dari proyek Laravel `0093-api-adoublee` ke **Node.js + Express.js v5 + PostgreSQL + Sequelize**, diselaraskan dengan **struktur folder, dependensi, dan pola kode proyek PWS** (`pertemuan-10`, `pertemuan-12`, `pertemuan-13`) serta pedoman **Final Project Pengembangan Web Service** (`docs/exam-guide/Semester_Review_dan_Final_Project_Web_Service.pdf`).

Proyek ini juga dilengkapi **Admin Panel (`/admin`)** yang diadaptasi dari halaman admin pada proyek Laravel aslinya (`dashboard`, `users`, `resources`, `audit-logs`).

---

## Fitur Utama (CRUDS)

| No | Fitur | Endpoint Utama | Operasi |
|---|---|---|---|
| 1 | **Authentication & Profile** | `/api/v1/auth/*`, `/api/v1/me` | Register, Login, Refresh Token (rotasi), Logout (blacklist), Profil |
| 2 | **Sources (Sumber Data)** | `/api/v1/sources` | Upload CSV/XLSX (`multer` v2), Link HTTPS/Google Sheets (SSRF Guard), CRUDS + Search |
| 3 | **Configs (Aturan Deteksi)** | `/api/v1/configs` | Pilih kolom kunci & normalisasi huruf/spasi, CRUDS + Search |
| 4 | **Analyses & History** | `/api/v1/analyses`, `/api/v1/history` | Deteksi duplikat otomatis, ringkasan AI opsional, retry, CRUDS + Search |
| 5 | **Reports (Laporan)** | `/api/v1/reports` | Detail grup duplikat, edit judul/catatan, ekspor CSV, CRUDS + Search |
| 6 | **Shares & Public Link** | `/api/v1/shares`, `/api/v1/public/shares/:token` | Token berbagi (SHA-256 hash), masa berlaku, revoke, akses publik rate-limited |
| 7 | **Admin RBAC, Stats & Panel** | `/admin`, `/api/v1/admin/*` | Dashboard statistik, kelola user, monitoring resources lintas user, & audit logs |

---

## Halaman Web & Dokumentasi

- **Beranda API**: `http://localhost:4000/` (atau sesuai `PORT` di `.env`)
- **Admin Panel**: `http://localhost:4000/admin` (login dengan akun admin: `admin@adoublee.test` / `password`)
- **Swagger UI**: `http://localhost:4000/api-docs`
- **OpenAPI JSON**: `http://localhost:4000/api-docs.json`

Fitur **Admin Panel (`/admin`)**:
1. **Ringkasan**: kartu statistik real-time dari `GET /api/v1/admin/stats` (Total Users, Sources, Configs, Analyses, Reports, Active Shares, Total Shares, Audit Logs).
2. **Kelola Pengguna**: tambah user baru, pencarian nama/email, filter peran, aktifkan/nonaktifkan akun, dan hapus akun.
3. **Monitoring Resources**: filter berdasarkan pemilik, 4 tab (`Sources`, `Analyses`, `Reports`, `Shares`), revoke share aktif, dan hapus item.
4. **Audit Logs**: pantau aktivitas pengguna & percobaan login gagal dengan filter `action`.
5. Mendukung **Mode Gelap / Terang** dan rotasi token otomatis di sisi browser.

---

## Arsitektur Sistem

```mermaid
flowchart LR
  Client["Browser (/admin) / Postman / Swagger UI"] --> Express["Express.js v5 (server.js / Vercel)"]
  Express --> MW["Middleware (Helmet, CORS, Rate Limit, JWT, RBAC, Multer 2)"]
  MW --> Routes["Routes (/api/v1/*)"]
  Routes --> Controller["Controllers (Validasi & Response JSON)"]
  Controller --> Service["Services (Logika Bisnis)"]
  Service --> Model["Sequelize ORM Auto-Loader (models/)"]
  Model --> PG["PostgreSQL (Supabase Cloud)"]
  Service --> Storage["File Storage (Supabase / uploads/)"]
```

---

## Struktur Folder (Konvensi PWS + Modular)

```text
pws-adoublee/
├── .sequelizerc              # Konfigurasi Sequelize CLI (config, models, seeders, migrations)
├── server.js                 # Entry point Express.js v5 (lokal & export app untuk Vercel)
├── api/index.js              # Re-export server.js untuk Vercel Serverless
├── vercel.json               # Routing deployment Vercel
├── config/
│   ├── env.js                # Pembacaan terpusat .env (mendukung alias PWS)
│   ├── config.js             # Konfigurasi Sequelize CLI (development / test / production)
│   ├── db.js                 # Koneksi & sinkronisasi Sequelize ramah serverless
│   └── swagger.js            # Setup Swagger UI (/api-docs) berbasis CDN
├── models/
│   ├── index.js              # Auto-loader Sequelize CLI + pemanggil .associate()
│   ├── user.js
│   ├── refreshToken.js
│   ├── source.js
│   ├── config.js
│   ├── analysis.js
│   ├── report.js
│   ├── reportGroup.js
│   ├── share.js
│   └── auditLog.js
├── migrations/               # Folder migrasi Sequelize CLI
├── seeders/                  # createDb.js, syncDb.js, seedAdmin.js
├── middleware/               # authMiddleware, roleMiddleware, uploadMiddleware, rateLimitMiddleware, errorMiddleware
├── utils/                    # AppError, jwt, pagination, validators, ssrfGuard, fileParser
├── services/                 # Logika bisnis (auth, source, config, analysis, report, share, user, audit, ai, storage)
├── controllers/              # Handler HTTP (Express 5 native async)
├── routes/                   # api.js (router utama) + route per fitur
├── public/
│   ├── index.html & style.css
│   └── admin/                # Admin Panel (index.html, style.css, admin.js — tanpa inline JS)
├── docs/
│   ├── openapi.yaml          # Spesifikasi Swagger / OpenAPI 3.0.3
│   └── exam-guide/           # PDF panduan mata kuliah
└── tests/
    ├── ssrfGuard.test.js     # Unit test SSRF guard & algoritma deteksi duplikat
    └── api.test.js           # Integration test seluruh endpoint API & Admin Panel
```

---

## Teknologi & Dependensi (Selaras PWS)

- **Runtime & Framework**: Node.js, **Express.js `^5.3.0`**
- **Database & ORM**: PostgreSQL (`pg ^8.23.1`, `pg-hstore`), **Sequelize `^6.37.8`**, **`sequelize-cli ^6.6.5`**
- **Security & Auth**: `bcryptjs ^3.0.3`, `jsonwebtoken ^9.0.3`, `helmet ^8.1.0`, `cors`, `express-rate-limit`
- **Upload & File Parsing**: **`multer ^2.5.0`**, `csv-parse`, `exceljs`
- **Docs & Dev Tooling**: `swagger-ui-express`, `js-yaml`, `dotenv ^18.0.10`, `nodemon ^3.1.14`

---

## Instalasi & Menjalankan Secara Lokal

### 1. Install dependency
```bash
npm install
```

### 2. Siapkan file `.env`
Salin `.env.example` menjadi `.env`. Mendukung variabel standar maupun alias PWS (`PORT`/`APP_PORT`, `DATABASE_URL`/`POSTGRES_URL`, `DB_NAME`/`DB_DATABASE`, `DB_USER`/`DB_USERNAME`):
```bash
cp .env.example .env
```

### 3. Buat database lokal, sinkronisasi tabel, & buat akun admin awal
```bash
npm run db:create
npm run db:sync
npm run db:seed
```
Kredensial admin default mengikuti `.env`:
- Email: `admin@adoublee.test`
- Password: `password`

### 4. Jalankan server development (`nodemon`)
```bash
npm run dev
```

### 5. Jalankan automated test
Test otomatis memakai SQLite *in-memory* dan `AI_PROVIDER=fake`:
```bash
npm test
```

---

## Deployment ke Vercel + Supabase

1. Buat proyek di **Supabase**, salin connection string PostgreSQL.
2. Push repositori `0093_Adoublee_PWS` ke GitHub (commit bertahap minimal 25 commit).
3. Import repositori ke **Vercel**, lalu isi Environment Variables:
   - `NODE_ENV=production`
   - `APP_URL=https://nama-project-anda.vercel.app`
   - `DB_DIALECT=postgres`
   - `POSTGRES_URL` (atau `DATABASE_URL`) = connection string Supabase
   - `DB_SSL=true`
   - `DB_AUTO_SYNC=true`
   - `JWT_SECRET=<string acak panjang>`
   - `AI_PROVIDER=fake` (atau `openai` + `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`)
   - *(Opsional)* `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`
4. Setelah deploy selesai, uji:
   - `https://nama-project-anda.vercel.app/admin` (Admin Panel)
   - `https://nama-project-anda.vercel.app/api-docs` (Swagger UI)
