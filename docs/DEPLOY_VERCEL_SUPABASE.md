# Panduan Deploy Gratis: Vercel + Supabase Free Tier

Seluruh layanan di bawah menggunakan paket **100% gratis** (tanpa kartu kredit):
- **Database PostgreSQL**: [Supabase Free Tier](https://supabase.com/pricing) (500 MB database, cukup jauh untuk demo & ujian)
- **Hosting Backend + Admin Panel + Swagger**: [Vercel Hobby Tier](https://vercel.com/pricing)

---

## Langkah 1: Buat Proyek Database di Supabase (Gratis)

1. Buka [supabase.com](https://supabase.com) lalu masuk dengan akun GitHub kamu.
2. Klik **New project**:
   - **Organization**: pilih default
   - **Name**: `adoublee-pws`
   - **Database Password**: buat password kuat dan **simpan sementara** (hindari karakter spesial seperti `@`, `#`, `?`, `/` agar URL koneksi tidak perlu di-encode)
   - **Region**: pilih yang terdekat, misalnya `Southeast Asia (Singapore)`
   - **Plan**: `Free`
3. Tunggu sekitar 1 sampai 2 menit sampai status proyek **Active**.
4. Klik tombol **Connect** di bagian atas dashboard Supabase:
   - Pilih tab **ORMs** atau **Connection string**
   - Pilih mode **Transaction pooler** (port **6543**, penting karena Vercel Serverless memakai IPv4)
   - Salin URI-nya, bentuknya seperti ini:
     ```text
     postgres://postgres.xxxxx:PASSWORD_KAMU@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres
     ```

---

## Langkah 2: Sinkronkan Tabel & Isi Data Dummy ke Supabase

Jalankan perintah berikut dari folder proyek `D:\Dev\PHP\laravel\pws-adoublee` di **PowerShell** (ganti `<SUPABASE_URI>` dengan URI Transaction Pooler tadi):

```powershell
$env:DATABASE_URL="<SUPABASE_URI>"
$env:DB_DIALECT="postgres"
$env:DB_SSL="true"
npm run db:sync
npm run db:seed:dummy
```

Jika berhasil, seluruh 9 tabel akan langsung terisi data dummy (3 sampai 5 baris per tabel) dan akun admin awal ikut dibuat.

> Tips: `seedDummy.js` bersifat **idempoten**, aman dijalankan ulang tanpa menggandakan data.

---

## Langkah 3: Import Repo GitHub ke Vercel (Gratis)

1. Pastikan commit terbaru sudah di-push ke repo `https://github.com/yuumuu/0093_Adoublee_PWS`.
2. Buka [vercel.com](https://vercel.com) lalu login dengan akun GitHub kamu.
3. Klik **Add New...** -> **Project**.
4. Pilih repo **`0093_Adoublee_PWS`**, klik **Import**.
5. Pada bagian **Framework Preset**, biarkan `Other` (otomatis memakai `vercel.json` dan `api/index.js`).
6. Buka bagian **Environment Variables**, lalu isi satu per satu:

| Name | Value |
|---|---|
| `NODE_ENV` | `production` |
| `DB_DIALECT` | `postgres` |
| `DATABASE_URL` | `<URI Transaction Pooler Supabase>` |
| `DB_SSL` | `true` |
| `DB_AUTO_SYNC` | `true` |
| `JWT_SECRET` | `<buat string acak minimal 32 karakter>` |
| `JWT_ACCESS_TTL_MINUTES` | `60` |
| `JWT_REFRESH_TTL_DAYS` | `30` |
| `AI_PROVIDER` | `fake` |
| `ADMIN_NAME` | `Administrator` |
| `ADMIN_EMAIL` | `admin@adoublee.test` |
| `ADMIN_PASSWORD` | `<ganti password admin produksi>` |

7. Klik **Deploy**. Tunggu kurang lebih 1 menit sampai muncul URL publik seperti `https://0093-adoublee-pws.vercel.app`.
8. Setelah URL publik muncul, kembali ke **Project Settings -> Environment Variables**, tambahkan:
   - `APP_URL` = `https://<domain-vercel-kamu>` (tanpa garis miring di akhir)
   Lalu lakukan **Redeploy** dari tab **Deployments** agar tautan share publik menggunakan URL online.

---

## Langkah 4: Checklist Pengujian Online

Ganti `<URL>` dengan domain Vercel kamu:

1. **Beranda & preview deteksi duplikat**: `<URL>/`
2. **Admin Panel**: `<URL>/admin` (login memakai `ADMIN_EMAIL` & `ADMIN_PASSWORD` yang kamu set di Vercel)
3. **Swagger UI**: `<URL>/api-docs` (jalankan `POST /auth/login` -> token Bearer otomatis terpasang)
4. **Demo tautan share publik (data dummy)**: `<URL>/api/v1/public/shares/demo-share-mahasiswa-2026`
5. **Health check JSON**: `<URL>/api/v1`

---

## Catatan Penting Paket Gratis

- **Supabase Free Tier** akan mem-pause database jika tidak ada aktivitas selama 7 hari. Sebelum presentasi/demo, buka dashboard Supabase dan klik **Restore** jika statusnya paused.
- File upload CSV/XLSX pada data dummy sudah disimpan sebagai `base64` di kolom `file_content`, sehingga fitur `POST /api/v1/analyses` langsung bekerja di Vercel Serverless tanpa setup Supabase Storage tambahan.
