# SIGAP API

REST API untuk aplikasi **SIGAP - Sistem Informasi Pelaporan Kejadian Darurat untuk Mendukung Pelayanan Publik**.
Dibangun dengan **NestJS 12**, **TypeORM**, dan **PostgreSQL** (data dapat dibuka di DBeaver),
dengan hak akses **RBAC + ABAC (CASL)** seperti contoh dosen (`nest-api-study`).

> SIGAP tidak terhubung langsung ke polisi, ambulans, atau damkar. Aplikasi hanya membuka aplikasi telepon
> dengan nomor layanan publik.

## Fitur

- Akun: daftar, verifikasi OTP, login password, login/daftar Google, refresh token, logout, pemulihan password
- Profil dan kontak darurat pribadi
- Layanan darurat terdekat (polisi, damkar, rumah sakit, PMI, BPBD, SAR) dengan 46 layanan awal
- Laporan kejadian dengan foto (kamera), kirim anonim
- Komunitas: feed, upvote/downvote (satu orang satu suara), laporkan postingan, komentar, label "Diduga hoax"
- Moderasi laporan dan pengelolaan data layanan (moderator/admin)
- Statistik laporan per bulan
- Asisten P3K berbasis aturan kata kunci (bukan AI), isinya tersimpan di database
- Manajemen user, role, dan permission (admin)

## Teknologi

NestJS 12, TypeORM 1.x, PostgreSQL 16, Passport JWT, argon2, CASL, class-validator, Joi, multer, Vitest.
Proyek memakai ESM (`"type": "module"`): impor antar file selalu berakhiran `.js`.

## Cara menjalankan

Prasyarat: Node.js 20/22/24, npm, dan Docker (untuk PostgreSQL) atau PostgreSQL yang sudah terpasang.

```bash
# 1. Pasang dependensi
npm install

# 2. Salin konfigurasi lalu isi nilainya (terutama JWT_SECRET dan DB_PASSWORD)
cp .env.example .env            # Windows: copy .env.example .env

# 3. Jalankan PostgreSQL (port 5433, database sigap_db)
docker compose up -d

# 4. Buat tabel lewat migrasi, lalu isi data awal (role, permission, akun, 46 layanan, panduan P3K)
npm run migration:run
npm run seed

# 5. Jalankan API
npm run start:dev               # http://localhost:3000
```

Cek: buka `http://localhost:3000/health`.

### Membuka data di DBeaver

Buat koneksi **PostgreSQL** baru: Host `localhost`, Port `5433`, Database `sigap_db`, Username `postgres`,
Password sesuai `DB_PASSWORD` di `.env`. Tabel ada di `Databases > sigap_db > Schemas > public > Tables`.

| Tabel | Isi |
|---|---|
| `users`, `roles`, `permissions`, `role_permissions`, `user_roles` | akun dan hak akses (RBAC) |
| `refresh_tokens`, `otp_codes` | sesi login dan kode OTP |
| `emergency_contacts` | kontak darurat pribadi |
| `emergency_services`, `national_hotlines` | layanan darurat dan nomor nasional |
| `reports`, `report_votes`, `report_flags`, `comments` | laporan dan interaksi komunitas |
| `first_aid_guides` | panduan P3K |
| `migrations` | riwayat migrasi |

### Akun awal (seeder)

| Role | Email | Password |
|---|---|---|
| admin | `admin@sigap.id` | `admin123456` |
| moderator | `moderator@sigap.id` | `moderator123456` |
| user | `warga@sigap.id` | `warga123456` |

Ganti password ini sebelum dipakai di luar uji coba.

## Perintah npm

| Perintah | Fungsi |
|---|---|
| `npm run start:dev` | menjalankan server dengan reload otomatis |
| `npm run build` | kompilasi TypeScript ke `dist/` |
| `npm run migration:generate -- src/migrations/NamaMigrasi` | membuat migrasi dari perubahan entity |
| `npm run migration:run` / `migration:revert` / `migration:show` | menjalankan / membatalkan / melihat migrasi |
| `npm run seed` | mengisi data awal (aman dijalankan berulang kali) |
| `npm test` | unit test (Vitest) |
| `node test/smoke.e2e.mjs` | uji end-to-end ke server yang berjalan (lihat bagian Pengujian) |

## Mengubah data layanan darurat

Edit `data/emergency_services.seed.json` lalu jalankan `npm run seed`. File seed menjadi acuan: nomor,
alamat, dan koordinat di database mengikuti isi file untuk layanan yang `id`-nya sama.

Aturan keselamatan: **nomor yang `phone_verified: false` tidak ditampilkan ke pengguna**; aplikasi memakai
nomor darurat nasional sesuai kategori. Untuk uji coba saja, `SHOW_UNVERIFIED_PHONES=true` menampilkan semua.

Panduan P3K ada di `data/first_aid.seed.json` (atau diedit lewat endpoint `/first-aid/guides`).

## Format response

Sukses:
```json
{ "success": true, "message": "Data berhasil diambil", "statusCode": 200, "data": { } }
```
Beberapa endpoint menambah properti di level atas (`token`, `user`, `national_numbers`, `guidance`, ...)
karena dibaca langsung oleh aplikasi mobile Flutter SIGAP.

Error:
```json
{ "success": false, "message": "Nomor HP/email atau password salah.", "statusCode": 401 }
```
Field JSON memakai snake_case (kontrak aplikasi mobile).

## Kompatibilitas dengan aplikasi Flutter

Bentuk endpoint dan field disamakan dengan backend Express sebelumnya sehingga aplikasi Flutter tidak
perlu diubah. Perbedaan yang perlu diketahui:
- ID kini berupa UUID (bukan `rep_1`, `post_1`, dst.); aplikasi memperlakukannya sebagai teks biasa.
- Alamat server dan port tetap `http://<host>:3000` (atur `PORT`).
- `JWT_EXPIRES_IN=7d` agar login aplikasi tidak habis dalam 15 menit. Jika aplikasi nanti memakai
  refresh token, pendekkan menjadi `15m`.

## Pengujian

- `npm test`: unit test aturan RBAC/ABAC dan utilitas.
- `node test/smoke.e2e.mjs`: 55 skenario ke server yang berjalan (akun, OTP, laporan + foto, komunitas,
  layanan terdekat, RBAC, ABAC, statistik, P3K). Jalankan setelah `migration:run` dan `seed`, dengan
  `OTP_DEV_MODE=true` dan `HOAX_THRESHOLD=2` di `.env`:
  ```bash
  npm run build && node dist/main      # terminal 1
  node test/smoke.e2e.mjs              # terminal 2 (atur API_URL jika port bukan 3000)
  ```
  Uji ini menambah data (akun dan laporan) di database yang dipakai; pakai database uji.

## Batasan yang sudah diketahui

- OTP belum dikirim lewat SMS/WhatsApp/email sungguhan. Pada `OTP_DEV_MODE=true` kode ikut di response
  dan log server.
- Blur wajah/plat nomor dan pengecekan metadata foto belum ada; foto disimpan apa adanya.
- Pengiriman pesan darurat (SMS/WhatsApp) dilakukan di sisi aplikasi, belum ada di API.
- Panel admin web belum dibuat; endpoint admin sudah tersedia.
- Isi panduan P3K belum ditinjau tenaga kesehatan.
- Belum ada pembatasan percobaan login (rate limiting) dan belum ada HTTPS (gunakan reverse proxy saat deploy).
- Dokumen OpenAPI belum dibuat.
- Data lama dari backend Express/SQLite tidak dimigrasikan; akun perlu mendaftar ulang.
