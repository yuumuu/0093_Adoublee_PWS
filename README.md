# Adoublee REST API (Express.js v5 + PostgreSQL + Sequelize)

Hasil *rewrite* dari proyek Laravel `0093-api-adoublee` ke **Node.js + Express.js v5 + PostgreSQL + Sequelize**, diselaraskan dengan **struktur folder, dependensi, dan pola kode proyek PWS** (`pertemuan-10`, `pertemuan-12`, `pertemuan-13`) serta pedoman **Final Project Pengembangan Web Service** (`docs/exam-guide/Semester_Review_dan_Final_Project_Web_Service.pdf`).

Proyek ini dilengkapi **Landing Page (`/`)** dengan pratinjau interaktif deteksi duplikat serta **Admin Panel (`/admin`)** yang diadaptasi dari halaman admin pada proyek Laravel aslinya (`triage`, `users`, `resources`, `audit-logs`).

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
| 7 | **Admin RBAC, Stats & Panel** | `/admin`, `/api/v1/admin/*` | Dashboard triage statistik, kelola user, monitoring resources lintas user, & audit logs |

---

## Halaman Web & Dokumentasi

- **Beranda API**: `http://localhost:4000/` (atau sesuai `PORT` di `.env`) — dilengkapi pratinjau interaktif normalisasi teks (`normalize_case` & `normalize_trim`) serta status langsung `/api/v1`.
- **Admin Panel**: `http://localhost:4000/admin` (login dengan akun admin: `admin@adoublee.test` / sesuai `ADMIN_PASSWORD` di `.env`).
- **Swagger UI**: `http://localhost:4000/api-docs` (token Bearer otomatis terpasang setelah `POST /auth/login`, `POST /auth/register`, atau `POST /auth/refresh`).
- **OpenAPI JSON**: `http://localhost:4000/api-docs.json`

Fitur **Admin Panel (`/admin`)**:
1. **Triage Operasional**: *metrics ribbon* dari `GET /api/v1/admin/stats` (Pengguna, Sources, Configs, Analyses, Reports, Share aktif, Audit log), tabel analisis terbaru, dan aliran aktivitas audit.
2. **Pengguna**: tambah user baru (form *collapsible*), pencarian nama/email, filter peran, aktifkan/nonaktifkan akun, dan hapus akun dengan dialog konfirmasi.
3. **Resources**: filter berdasarkan pemilik, 4 tab (`Sources`, `Analyses`, `Reports`, `Shares`), *revoke* share aktif, dan hapus item.
4. **Audit Logs**: pantau aktivitas pengguna & percobaan login gagal dengan filter `action`.
5. Mendukung **Mode Terang / Gelap**, navigasi *mobile drawer*, ikon lokal **Solar Linear** dari [icons.d2studio.dev](https://icons.d2studio.dev/icons), dan rotasi token otomatis di browser.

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

## Entity Relationship Diagram (ERD)

Seluruh skema basis data berikut sesuai langsung dengan 9 model Sequelize di folder `models/`.

```mermaid
erDiagram
  users {
    int id PK
    varchar name
    varchar email UK
    varchar password
    enum role "admin | user"
    boolean is_active
    timestamp created_at
    timestamp updated_at
  }

  refresh_tokens {
    int id PK
    int user_id FK
    varchar token_hash UK
    timestamp expires_at
    timestamp revoked_at "nullable"
    timestamp created_at
    timestamp updated_at
  }

  sources {
    int id PK
    int user_id FK
    enum type "file | link"
    varchar name
    varchar original_name "nullable"
    varchar storage_path "nullable"
    text source_url "nullable"
    varchar sheet_gid "nullable"
    text file_content "nullable (base64)"
    json columns "nullable"
    int row_count
    enum status "new | ready | failed"
    timestamp created_at
    timestamp updated_at
  }

  configs {
    int id PK
    int user_id FK
    varchar name
    json key_columns
    boolean normalize_case
    boolean normalize_trim
    timestamp created_at
    timestamp updated_at
  }

  analyses {
    int id PK
    int user_id FK
    int source_id FK "nullable"
    int config_id FK "nullable"
    varchar label
    enum status "queued | processing | done | failed"
    timestamp ai_consent_at "nullable"
    text error_message "nullable"
    timestamp hidden_at "nullable"
    timestamp started_at "nullable"
    timestamp finished_at "nullable"
    timestamp created_at
    timestamp updated_at
  }

  reports {
    int id PK
    int analysis_id FK "UNIQUE"
    int user_id FK
    varchar title
    text notes "nullable"
    text summary "nullable"
    int duplicate_group_count
    int affected_row_count
    varchar ai_model "nullable"
    timestamp created_at
    timestamp updated_at
  }

  report_groups {
    int id PK
    int report_id FK
    text key_value
    json row_numbers
    int row_count
    timestamp created_at
    timestamp updated_at
  }

  shares {
    int id PK
    int user_id FK
    int report_id FK
    varchar token_hash UK
    timestamp expires_at
    timestamp revoked_at "nullable"
    timestamp created_at
    timestamp updated_at
  }

  audit_logs {
    int id PK
    int actor_id FK "nullable"
    varchar action
    varchar target_type
    int target_id
    varchar ip "nullable (max 45)"
    timestamp created_at
  }

  users ||--o{ refresh_tokens : "memiliki (CASCADE)"
  users ||--o{ sources : "mengunggah (CASCADE)"
  users ||--o{ configs : "membuat (CASCADE)"
  users ||--o{ analyses : "menjalankan (CASCADE)"
  users ||--o{ reports : "memiliki (CASCADE)"
  users ||--o{ shares : "membagikan (CASCADE)"
  users |o--o{ audit_logs : "mencatat aksi (SET NULL)"
  sources |o--o{ analyses : "sumber data (SET NULL)"
  configs |o--o{ analyses : "aturan deteksi (SET NULL)"
  analyses ||--o| reports : "menghasilkan (CASCADE)"
  reports ||--o{ report_groups : "berisi grup (CASCADE)"
  reports ||--o{ shares : "dibagikan lewat (CASCADE)"
```

### Ringkasan Entitas & Relasi

| Tabel | Fungsi Bisnis | Primary / Unique Key | Foreign Key & Aturan `ON DELETE` |
|---|---|---|---|
| `users` | Akun pengguna (`user` & `admin`), status aktif, dan hash password `bcryptjs` | `id` (PK), `email` (UK) | - |
| `refresh_tokens` | Menyimpan hash SHA-256 refresh token untuk rotasi & pencabutan sesi | `id` (PK), `token_hash` (UK) | `user_id` -> `users.id` (`CASCADE`) |
| `sources` | Sumber data tabular (file CSV/XLSX `base64` atau tautan HTTPS/Google Sheets) | `id` (PK) | `user_id` -> `users.id` (`CASCADE`) |
| `configs` | Aturan deteksi duplikat (`key_columns`, `normalize_case`, `normalize_trim`) | `id` (PK) | `user_id` -> `users.id` (`CASCADE`) |
| `analyses` | Riwayat eksekusi deteksi duplikat, status proses, *retry*, dan *soft hide* (`hidden_at`) | `id` (PK) | `user_id` -> `users.id` (`CASCADE`), `source_id` -> `sources.id` (`SET NULL`), `config_id` -> `configs.id` (`SET NULL`) |
| `reports` | Ringkasan hasil analisis (relasi 1-ke-1 dengan `analyses`), catatan, dan metrik AI | `id` (PK), `analysis_id` (UK) | `analysis_id` -> `analyses.id` (`CASCADE`), `user_id` -> `users.id` (`CASCADE`) |
| `report_groups` | Daftar kelompok baris duplikat untuk tiap nilai kunci pada laporan | `id` (PK) | `report_id` -> `reports.id` (`CASCADE`) |
| `shares` | Tautan berbagi laporan publik dengan hash SHA-256 token, `expires_at`, dan `revoked_at` | `id` (PK), `token_hash` (UK) | `user_id` -> `users.id` (`CASCADE`), `report_id` -> `reports.id` (`CASCADE`) |
| `audit_logs` | Log aktivitas pengguna & percobaan login gagal (append-only, tanpa `updated_at`) | `id` (PK) | `actor_id` -> `users.id` (`SET NULL`) |

---

## Use Case Diagram & Spesifikasi

### Deskripsi Aktor

| Aktor | Keterangan |
|---|---|
| **Guest / Publik** | Pengunjung tanpa token JWT. Hanya dapat mendaftar (`UC-01`), login (`UC-02`), membuka dokumentasi (`/`, `/api-docs`), serta membaca laporan publik melalui token *share* aktif (`UC-19`). Tidak dapat melakukan rotasi *refresh token* sebelum memiliki sesi terautentikasi. |
| **User (Terautentikasi)** | Pengguna berperan `user` dengan Bearer JWT valid. Memiliki akses terisolasi per `user_id` miliknya sendiri untuk rotasi token, logout, profil, riwayat, sumber data, konfigurasi, analisis, laporan, dan tautan *share*. |
| **Admin (RBAC)** | Pengguna berperan `admin` yang **mewarisi seluruh kapabilitas `User`** (relasi generalisasi `Admin -> User`) dengan cakupan lintas pengguna di endpoint utama (`/sources`, `/configs`, `/analyses`, `/reports`, `/shares`, `/history`), ditambah fitur administratif khusus di konsol `/admin` dan `/api/v1/admin/*` (statistik triage, kelola akun, monitoring resource termasuk analisis yang disembunyikan user dari riwayat, serta audit logs). |

### Diagram Use Case

```mermaid
flowchart LR
  Guest["Guest / Publik"]
  User["User (Terautentikasi)"]
  Admin["Admin (RBAC)"]

  Admin -. "mewarisi hak akses" .-> User

  subgraph System["Sistem Adoublee REST API"]
    subgraph AuthMod["Autentikasi & Profil"]
      UC01(["UC-01: Registrasi Akun"])
      UC02(["UC-02: Login & Terima JWT"])
      UC03(["UC-03: Rotasi Refresh Token"])
      UC04(["UC-04: Logout & Cabut Sesi"])
      UC05(["UC-05: Lihat & Ubah Profil"])
      UC06(["UC-06: Kelola Riwayat Analisis"])
    end

    subgraph DataMod["Sumber Data & Konfigurasi"]
      UC07(["UC-07: Unggah CSV / XLSX"])
      UC08(["UC-08: Daftar Tautan HTTPS / Sheets"])
      UC09(["UC-09: Kelola & Cari Sumber Data (RUDS)"])
      UC10(["UC-10: CRUDS Konfigurasi Deteksi"])
    end

    subgraph AnaMod["Analisis & Laporan"]
      UC11(["UC-11: Jalankan Analisis Duplikat"])
      UC12(["UC-12: Kelola & Cari Analisis (RUDS)"])
      UC13(["UC-13: Retry Analisis Failed"])
      UC14(["UC-14: Kelola & Cari Laporan (RUDS)"])
      UC15(["UC-15: Lihat Grup Duplikat"])
      UC16(["UC-16: Ekspor Laporan CSV"])
    end

    subgraph ShareMod["Berbagi Laporan"]
      UC17(["UC-17: CRUDS Tautan Share"])
      UC18(["UC-18: Revoke Tautan Share"])
      UC19(["UC-19: Akses Laporan Publik"])
    end

    subgraph AdminMod["Administrasi & Audit"]
      UC20(["UC-20: Statistik & Triage Sistem"])
      UC21(["UC-21: Kelola Akun Pengguna"])
      UC22(["UC-22: Monitoring & Kelola Resource"])
      UC23(["UC-23: Pantau Audit Logs"])
    end
  end

  Guest --> UC01
  Guest --> UC02
  Guest --> UC19

  User --> UC03
  User --> UC04
  User --> UC05
  User --> UC06
  User --> UC07
  User --> UC08
  User --> UC09
  User --> UC10
  User --> UC11
  User --> UC12
  User --> UC14
  User --> UC17

  Admin --> UC20
  Admin --> UC21
  Admin --> UC22
  Admin --> UC23

  UC13 -. "<<extend>>" .-> UC11
  UC11 -. "menghasilkan otomatis" .-> UC14
  UC15 -. "<<extend>>" .-> UC14
  UC16 -. "<<extend>>" .-> UC14
  UC18 -. "<<extend>>" .-> UC17
```

### Tabel Spesifikasi Use Case (`UC-01` s/d `UC-23`)

| ID | Use Case | Aktor | Endpoint API | Deskripsi / Aturan Bisnis |
|---|---|---|---|---|
| `UC-01` | Registrasi akun baru | Guest | `POST /api/v1/auth/register` | Membuat akun baru berperan `user`, validasi email unik, hash password `bcryptjs`, lalu menerbitkan pasangan token JWT. |
| `UC-02` | Login & terbitkan JWT | Guest | `POST /api/v1/auth/login` | Verifikasi email/password dengan pembatasan login gagal (`loginRateLimiter`); mencatat `login.failed` ke `audit_logs` bila gagal. Setelah login berhasil, pengguna memperoleh sesi sebagai `User` atau `Admin`. |
| `UC-03` | Rotasi refresh token | User, Admin | `POST /api/v1/auth/refresh` | Menukar refresh token lama yang valid menjadi pasangan access/refresh token baru dan mencabut token lama. |
| `UC-04` | Logout & cabut sesi | User, Admin | `POST /api/v1/auth/logout` | Mencabut refresh token serta access token aktif milik pengguna (respons `204 No Content`). |
| `UC-05` | Lihat & perbarui profil | User, Admin | `GET /api/v1/me`, `PATCH /api/v1/me` | Membaca profil akun saat ini atau memperbarui nama pengguna. |
| `UC-06` | Kelola riwayat analisis | User, Admin | `GET /api/v1/history`, `DELETE /api/v1/history/:id` | Menampilkan riwayat analisis (mendukung *search* & paginasi). `DELETE /api/v1/history/:id` hanya menyembunyikan (`hidden_at`) dari riwayat/daftar analisis user biasa, namun data tetap terlihat di monitoring `Admin`. (`User` terisolasi per `user_id`; `Admin` lintas pengguna.) |
| `UC-07` | Unggah file CSV/XLSX | User, Admin | `POST /api/v1/sources` (`multipart/form-data`) | Validasi ekstensi `.csv`/`.xlsx` dan batas ukuran via `multer` v2; *parsing* kolom/jumlah baris lalu simpan ke storage / `file_content` base64. (`User` terisolasi per `user_id`; `Admin` lintas pengguna.) |
| `UC-08` | Daftarkan tautan HTTPS / Google Sheets | User, Admin | `POST /api/v1/sources` (`application/json`) | Hanya mengizinkan URL `https://` yang lolos **SSRF Guard** (memblokir IP privat, loopback, link-local), lalu mengunduh & *parsing* tabel. (`User` terisolasi per `user_id`; `Admin` lintas pengguna.) |
| `UC-09` | Kelola & cari sumber data (RUDS) | User, Admin | `GET / PATCH / DELETE /api/v1/sources*` | Daftar (filter `search`, `type`, `from`, `to`), detail, ubah nama, dan hapus sumber (tolak `409` jika ada analisis aktif). Operasi Create dilakukan melalui `UC-07` atau `UC-08`. (`User` terisolasi per `user_id`; `Admin` lintas pengguna.) |
| `UC-10` | CRUDS konfigurasi deteksi | User, Admin | `GET / POST / PATCH / DELETE /api/v1/configs*` | Menyimpan & mengelola `key_columns`, `normalize_case`, dan `normalize_trim`. (`User` terisolasi per `user_id`; `Admin` lintas pengguna.) |
| `UC-11` | Jalankan analisis duplikat | User, Admin | `POST /api/v1/analyses` | Menjalankan deteksi duplikat dalam satu transaksi DB, opsional ringkasan AI (`ai_consent`), serta otomatis membuat `reports` dan `report_groups`. (`User` terisolasi per `user_id`; `Admin` lintas pengguna.) |
| `UC-12` | Kelola & cari analisis (RUDS) | User, Admin | `GET / PATCH / DELETE /api/v1/analyses*` | Daftar (filter `search`, `status`, `source_id`), detail, ubah label/konfigurasi, dan hapus analisis beserta laporannya. Operasi Create dilakukan melalui `UC-11`; mengubah `config_id` via `PATCH` otomatis menjalankan ulang analisis (`runAnalysis`). (`User` terisolasi per `user_id`; `Admin` lintas pengguna.) |
| `UC-13` | Ulangi analisis gagal | User, Admin | `POST /api/v1/analyses/:id/retry` | Memproses ulang analisis berstatus `failed` (mengembalikan `409` jika status bukan `failed`). (`User` terisolasi per `user_id`; `Admin` lintas pengguna.) |
| `UC-14` | Kelola & cari laporan (RUDS) | User, Admin | `GET / PATCH / DELETE /api/v1/reports*` | Melihat daftar & detail laporan, memperbarui judul/catatan, atau menghapus laporan. Tidak ada endpoint `POST /reports` karena laporan dibuat otomatis oleh `UC-11`. (`User` terisolasi per `user_id`; `Admin` lintas pengguna.) |
| `UC-15` | Lihat grup duplikat | User, Admin | `GET /api/v1/reports/:id/groups` | Menampilkan daftar kelompok duplikat beserta nomor barisnya (`row_numbers`) dengan fitur pencarian & paginasi. (`User` terisolasi per `user_id`; `Admin` lintas pengguna.) |
| `UC-16` | Ekspor laporan CSV | User, Admin | `GET /api/v1/reports/:id/export?format=csv` | Mengunduh ringkasan kelompok duplikat dalam format berkas `text/csv`. (`User` terisolasi per `user_id`; `Admin` lintas pengguna.) |
| `UC-17` | CRUDS tautan share | User, Admin | `GET / POST / PATCH / DELETE /api/v1/shares*` | Membuat tautan berbagi (`expires_in_days`: `1`, `7`, atau `30`; token asli hanya tampil sekali dan disimpan sebagai hash SHA-256), memperpanjang, atau menghapus. (`User` terisolasi per `user_id`; `Admin` lintas pengguna.) |
| `UC-18` | Cabut tautan share aktif | User, Admin | `POST /api/v1/shares/:id/revoke` | Mengisi `revoked_at` sehingga tautan publik langsung tidak dapat diakses (`404`). (`User` terisolasi per `user_id`; `Admin` lintas pengguna.) |
| `UC-19` | Akses laporan publik | Guest | `GET /api/v1/public/shares/:token` | Membuka laporan publik tanpa login menggunakan token *share* aktif dan dibatasi per IP (`publicShareRateLimiter`). |
| `UC-20` | Statistik & triage sistem | Admin | `GET /api/v1/admin/stats` | Mengambil ringkasan jumlah seluruh entitas (`users`, `sources`, `configs`, `analyses`, `reports`, `active_shares`, `audit_logs`). |
| `UC-21` | Kelola akun pengguna | Admin | `GET / POST / PATCH / DELETE /api/v1/admin/users*`, `POST /api/v1/admin/users/:id/toggle-active` | Membuat akun baru, mencari/memfilter pengguna, mengubah status aktif (`is_active`), dan menghapus akun lintas pengguna. |
| `UC-22` | Monitoring & kelola resource | Admin | `GET / PATCH / DELETE /api/v1/admin/{sources,configs,analyses,reports,shares}*`, `POST /api/v1/admin/shares/:id/revoke` | Memantau seluruh data lintas pengguna (filter `user_id`), termasuk analisis yang disembunyikan user dari riwayat (`hidden_at`). Seluruh aksi mutasi resource oleh Admin (`PATCH`, `DELETE`, `revoke`) otomatis dicatat ke `audit_logs`. |
| `UC-23` | Pantau catatan audit | Admin | `GET /api/v1/admin/audit-logs` | Membaca rekaman aktivitas & percobaan login gagal dengan filter `action` dan paginasi. |

> **Catatan endpoint utilitas publik**: `GET /` (landing page / info JSON), `GET /api/v1` (status API), `GET /api-docs` (Swagger UI), `GET /api-docs.json` (spesifikasi OpenAPI), dan `GET /admin` (Admin Panel).

### Alur Skenario Utama (End-to-End)

1. **Alur Deteksi Duplikat oleh User**:
   - Registrasi (`UC-01`) atau Login (`UC-02`) untuk memperoleh `access_token` dan `refresh_token`.
   - Unggah berkas CSV/XLSX (`UC-07`) atau daftarkan tautan HTTPS/Google Sheets (`UC-08`).
   - Buat aturan deteksi kolom kunci & normalisasi (`UC-10`).
   - Jalankan analisis duplikat (`UC-11`) -> sistem menyimpan hasil di `analyses`, `reports`, dan `report_groups`.
   - Tinjau grup duplikat (`UC-15`), ekspor CSV (`UC-16`), atau buat tautan *share* publik (`UC-17`) untuk diakses Guest (`UC-19`).
   - Jika analisis gagal (`failed`), ada 2 cara pemulihan: perbaiki isi konfigurasi (`PATCH /configs/:id`) lalu jalankan ulang (`UC-13`), atau ganti `config_id` melalui `PATCH /analyses/:id` (`UC-12`) yang langsung menjalankan ulang analisis secara otomatis.

2. **Alur Monitoring oleh Admin**:
   - Login sebagai Admin melalui `/admin` atau `POST /api/v1/auth/login` (`UC-02`) menggunakan akun berperan `admin`.
   - Pantau ringkasan sistem, analisis terbaru, dan aktivitas audit pada halaman **Triage Operasional** (`UC-20`, `UC-23`).
   - Kelola akun pengguna (tambah, cari, nonaktifkan/aktifkan, hapus) di menu **Pengguna** (`UC-21`).
   - Awasi data lintas pengguna (termasuk analisis yang disembunyikan user dari riwayat), cabut tautan *share* aktif, atau hapus resource bermasalah di menu **Resources** (`UC-22`). Seluruh aksi moderasi resource oleh Admin otomatis terekam di **Audit Logs**.
   - Telusuri histori kejadian, aksi admin, dan percobaan login gagal (`login.failed`) di menu **Audit Logs** (`UC-23`).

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
│   └── swagger.js            # Setup Swagger UI (/api-docs) lokal & Vercel CDN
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
├── seeders/                  # createDb.js, syncDb.js, seedAdmin.js, seedDummy.js
├── middleware/               # authMiddleware, roleMiddleware, uploadMiddleware, rateLimitMiddleware, errorMiddleware
├── utils/                    # AppError, jwt, pagination, validators, ssrfGuard, fileParser
├── services/                 # Logika bisnis (auth, source, config, analysis, report, share, user, audit, ai, storage)
├── controllers/              # Handler HTTP (Express 5 native async)
├── routes/                   # api.js (router utama) + route per fitur
├── public/
│   ├── icons-d2.svg          # Sprite SVG lokal ikon Solar Linear (icons.d2studio.dev)
│   ├── index.html            # Landing page + pratinjau interaktif deteksi duplikat
│   ├── style.css
│   ├── landing.js
│   ├── swagger-auto-auth.js  # Pemasangan otomatis token Bearer pada Swagger UI
│   └── admin/                # Admin Panel (index.html, style.css, admin.js tanpa inline JS)
├── docs/
│   ├── openapi.yaml          # Spesifikasi Swagger / OpenAPI 3.0.3
│   ├── DEPLOY_VERCEL_SUPABASE.md # Panduan deploy gratis Vercel + Supabase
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

### 3. Buat database lokal, sinkronisasi tabel, & isi data awal
```bash
npm run db:create
npm run db:sync
npm run db:seed
```
Untuk mengisi data dummy idempoten (3 sampai 5 baris di seluruh 9 tabel):
```bash
npm run db:seed:dummy
```

Akun bawaan hasil seeder:
- **Admin**: `admin@adoublee.test` / sesuai `ADMIN_PASSWORD` di `.env` (default `password`)
- **User demo**: `rina.kusuma@kampus.ac.id` atau `dimas.pratama@kampus.ac.id` / `password123`
- **Demo share publik**: `/api/v1/public/shares/demo-share-mahasiswa-2026`
- **Demo share admin**: `/api/v1/public/shares/demo-share-admin-2026`

> **Tips Swagger UI**: login dengan akun `admin@adoublee.test` untuk langsung melihat seluruh data lintas pengguna di endpoint utama (`/sources`, `/configs`, `/analyses`, `/reports`, `/shares`, `/history`) maupun `/admin/*` (termasuk `/admin/configs` dengan filter opsional `?user_id=...`). Akun user biasa (`rina.kusuma@kampus.ac.id`) tetap terisolasi dan hanya melihat datanya sendiri.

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

Panduan langkah demi langkah (paket **100% gratis** Vercel Hobby + Supabase Free Tier) tersedia lengkap di [docs/DEPLOY_VERCEL_SUPABASE.md](docs/DEPLOY_VERCEL_SUPABASE.md).

Ringkasan singkat:
1. Buat proyek PostgreSQL di **Supabase**, salin URI **Transaction pooler** (port `6543`).
2. Jalankan `npm run db:sync` dan `npm run db:seed:dummy` ke URI Supabase tersebut.
3. Import repositori `0093_Adoublee_PWS` ke **Vercel** dan isi seluruh Environment Variables (`NODE_ENV`, `DB_DIALECT`, `DATABASE_URL`, `DB_SSL`, `DB_AUTO_SYNC`, `JWT_SECRET`, `APP_URL`, `AI_PROVIDER`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`).
4. Verifikasi URL produksi: `/`, `/admin`, `/api-docs`, `/api/v1`, dan `/api/v1/public/shares/demo-share-mahasiswa-2026`.
