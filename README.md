# Adoublee REST API (Express.js + PostgreSQL + Sequelize)

Hasil *rewrite* (penulisan ulang) dari proyek Laravel `0093-api-adoublee` ke **Node.js + Express.js + PostgreSQL + Sequelize** sesuai pedoman **Final Project Pengembangan Web Service** (`docs/exam-guide/Semester_Review_dan_Final_Project_Web_Service.pdf`).

Kode ditulis menggunakan **CommonJS** yang sederhana, modular, dan diberi komentar singkat berbahasa Indonesia agar mudah dipelajari untuk **presentasi & wawancara teknis**.

---

## Fitur Utama (CRUDS)

| No | Fitur | Endpoint Utama | Operasi |
|---|---|---|---|
| 1 | **Authentication & Profile** | `/api/v1/auth/*`, `/api/v1/me` | Register, Login, Refresh Token (rotasi), Logout (blacklist), Profil |
| 2 | **Sources (Sumber Data)** | `/api/v1/sources` | Upload CSV/XLSX (`multer`), Link HTTPS/Google Sheets (SSRF Guard), CRUDS + Search |
| 3 | **Configs (Aturan Deteksi)** | `/api/v1/configs` | Pilih kolom kunci & normalisasi huruf/spasi, CRUDS + Search |
| 4 | **Analyses & History** | `/api/v1/analyses`, `/api/v1/history` | Deteksi duplikat otomatis, ringkasan AI opsional, retry, CRUDS + Search |
| 5 | **Reports (Laporan)** | `/api/v1/reports` | Detail grup duplikat, edit judul/catatan, ekspor CSV, CRUDS + Search |
| 6 | **Shares & Public Link** | `/api/v1/shares`, `/api/v1/public/shares/:token` | Token berbagi (SHA-256 hash), masa berlaku, revoke, akses publik rate-limited |
| 7 | **Admin RBAC & Audit Logs** | `/api/v1/admin/*` | Kelola seluruh user (toggle aktif), source, analysis, report, share, dan log audit |

---

## Arsitektur Sistem

```mermaid
flowchart LR
  Client["Web / Mobile / Postman / Swagger UI"] --> Express["Express.js (Vercel / Lokal)"]
  Express --> MW["Middleware (Helmet, CORS, Rate Limit, JWT, RBAC, Multer)"]
  MW --> Routes["Routes (/api/v1/*)"]
  Routes --> Controller["Controllers (Validasi & Response JSON)"]
  Controller --> Service["Services (Logika Bisnis)"]
  Service --> Model["Sequelize ORM (Models & Relasi)"]
  Model --> PG["PostgreSQL (Supabase Cloud)"]
  Service --> Storage["File Storage (Supabase / uploads/)"]
```

---

## Entity Relationship Diagram (ERD)

```mermaid
erDiagram
  USERS ||--o{ REFRESH_TOKENS : has
  USERS ||--o{ SOURCES : owns
  USERS ||--o{ CONFIGS : owns
  USERS ||--o{ ANALYSES : runs
  USERS ||--o{ REPORTS : owns
  USERS ||--o{ SHARES : creates
  USERS ||--o{ AUDIT_LOGS : triggers
  SOURCES ||--o{ ANALYSES : used_in
  CONFIGS ||--o{ ANALYSES : configures
  ANALYSES ||--|| REPORTS : generates
  REPORTS ||--o{ REPORT_GROUPS : contains
  REPORTS ||--o{ SHARES : shared_via
```

---

## Struktur Folder (Panduan Belajar)

Urutan paling mudah untuk membaca alur kode:

```text
pws-adoublee/
├── server.js                 # Entry point untuk menjalankan server lokal
├── api/index.js              # Entry point untuk Vercel Serverless
├── vercel.json               # Konfigurasi routing deployment Vercel
├── docs/
│   ├── openapi.yaml          # Spesifikasi Swagger / OpenAPI 3.0.3
│   └── exam-guide/           # PDF panduan mata kuliah
├── src/
│   ├── app.js                # Merakit middleware, Swagger, routes, error handler
│   ├── config/
│   │   ├── env.js            # Pembacaan terpusat variabel .env
│   │   ├── database.js       # Koneksi Sequelize (PostgreSQL / SQLite test)
│   │   └── swagger.js        # Setup Swagger UI (/api-docs) berbasis CDN
│   ├── models/               # 9 tabel Sequelize + index.js (relasi antar tabel)
│   ├── middlewares/          # auth (JWT), role (RBAC), upload (Multer), rateLimit, error
│   ├── utils/                # AppError (RFC 7807), jwt, pagination, validators, ssrfGuard, fileParser
│   ├── services/             # Logika bisnis utama (deteksi duplikat, AI, storage, auth, dll.)
│   ├── controllers/          # Menerima req, memvalidasi input, memanggil service, kirim res
│   ├── routes/               # Daftar URL endpoint per fitur di bawah /api/v1
│   └── seeders/              # syncDb.js & seedAdmin.js
└── tests/
    ├── ssrfGuard.test.js     # Unit test SSRF guard & algoritma deteksi duplikat
    └── api.test.js           # Integration test seluruh endpoint API
```

---

## Instalasi & Menjalankan Secara Lokal

### 1. Install dependency
```bash
npm install
```

### 2. Siapkan file `.env`
Salin `.env.example` menjadi `.env`, lalu sesuaikan koneksi database PostgreSQL / Supabase dan `JWT_SECRET`:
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

### 4. Jalankan server development
```bash
npm run dev
```
- Base API: `http://localhost:3000/api/v1`
- Swagger UI: `http://localhost:3000/api-docs`
- OpenAPI JSON: `http://localhost:3000/api-docs.json`

### 5. Jalankan automated test
Test otomatis memakai SQLite *in-memory* dan `AI_PROVIDER=fake` sehingga langsung jalan tanpa setup PostgreSQL dulu:
```bash
npm test
```

---

## Deployment ke Vercel + Supabase

1. **Buat proyek di Supabase**, salin *Connection String* PostgreSQL (Transaction/Session Pooler).
2. **Push kode ke GitHub** dengan format nama repositori `4NIMBelakang_NamaProject_PWS` (commit bertahap minimal 25 commit sesuai pedoman).
3. **Import repositori ke Vercel**, lalu tambahkan *Environment Variables* berikut di pengaturan proyek Vercel:
   - `NODE_ENV=production`
   - `APP_URL=https://nama-project-anda.vercel.app`
   - `DB_DIALECT=postgres`
   - `DATABASE_URL=<connection string supabase>`
   - `DB_SSL=true`
   - `DB_AUTO_SYNC=true`
   - `JWT_SECRET=<string acak panjang>`
   - `AI_PROVIDER=fake` (atau `openai` beserta `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`)
   - *(Opsional tapi disarankan)* `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` untuk penyimpanan file upload persisten.
4. Setelah deploy selesai, buka `https://nama-project-anda.vercel.app/api-docs` untuk menguji API langsung lewat Swagger UI.

---

## Contoh Alur Penggunaan (`curl`)

```bash
# 1. Login -> dapatkan JWT access_token
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@adoublee.test","password":"password"}'

# 2. Upload file CSV
curl -X POST http://localhost:3000/api/v1/sources \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -F "file=@data.csv"

# 3. Buat konfigurasi deteksi duplikat
curl -X POST http://localhost:3000/api/v1/configs \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Cek Email","key_columns":["email"],"normalize_case":true,"normalize_trim":true}'

# 4. Jalankan analisis
curl -X POST http://localhost:3000/api/v1/analyses \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"source_id":1,"config_id":1,"ai_consent":true}'

# 5. Lihat laporan & ekspor CSV
curl http://localhost:3000/api/v1/reports/1 \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
curl http://localhost:3000/api/v1/reports/1/export?format=csv \
  -H "Authorization: Bearer <ACCESS_TOKEN>"

# 6. Buat tautan berbagi publik
curl -X POST http://localhost:3000/api/v1/shares \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"report_id":1,"expires_in_days":7}'
```

---

## Progress Mingguan (Template Pengumpulan)

| Minggu | Target / Pekerjaan | Status |
|---|---|---|
| Minggu 1 | Inisialisasi proyek Express, konfigurasi env, koneksi PostgreSQL & Sequelize | Selesai |
| Minggu 2 | Desain 9 model + relasi, auth JWT + refresh token rotation + RBAC | Selesai |
| Minggu 3 | CRUDS Sources (Multer + SSRF Guard), Configs, Analyses, Reports, Shares | Selesai |
| Minggu 4 | Swagger `/api-docs`, automated test, konfigurasi deploy Vercel & Supabase | Selesai |
