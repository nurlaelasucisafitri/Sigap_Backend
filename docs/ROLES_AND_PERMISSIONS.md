# Role dan Permission SIGAP API

Hak akses SIGAP dikelola dengan **RBAC** (Role-Based Access Control) yang tersimpan di DATABASE
(tabel `roles`, `permissions`, `role_permissions`, `user_roles`), ditambah **ABAC** (Attribute-Based
Access Control) memakai CASL untuk aturan "hanya milik sendiri" (permission berakhiran `.own`).

Sumber data awal (seeder): `src/common/constants/rbac.constants.ts`, dijalankan dengan `npm run seed`.
Setelah di-seed, admin dapat mengubah role/permission lewat endpoint `/roles`, `/permissions`, `/users`
tanpa mengubah kode.

## Format nama permission

- `<module>.<action>` : boleh pada semua data. Contoh `report.moderate`.
- `<module>.<action>.own` : hanya pada data milik sendiri (kolom `author_id` sama dengan user login).
  Contoh `report.edit.own`.
- `<module>.manage` : semua action pada module itu.

## Alur pengecekan

1. `JwtAuthGuard` memastikan token valid.
2. `PermissionsGuard` membaca `@RequirePermissions('...')` pada route, lalu mencocokkannya dengan
   permission milik user dari database.
3. Untuk aturan `.own`, service memeriksa kepemilikan data lewat CASL (`ensureCan`); jika bukan
   pemilik, hasilnya 403.

## Role

| Role | Tujuan |
|---|---|
| `admin` | Akses penuh, termasuk kelola akun, role, permission |
| `moderator` | Mengelola data layanan, memoderasi laporan dan komentar, melihat statistik seluruhnya |
| `user` | Warga pengguna aplikasi mobile |

## Matriks permission

| Permission | admin | moderator | user |
|---|:-:|:-:|:-:|
| `service.view` (layanan terdekat) | ✓ | ✓ | ✓ |
| `service.create` | ✓ | ✓ | |
| `service.edit` | ✓ | ✓ | |
| `service.delete` (nonaktifkan layanan) | ✓ | | |
| `report.view` (feed dan komentar) | ✓ | ✓ | ✓ |
| `report.create` | ✓ | ✓ | ✓ |
| `report.edit` (semua laporan) | ✓ | ✓ | |
| `report.edit.own` | ✓ | | ✓ |
| `report.delete` (semua laporan) | ✓ | ✓ | |
| `report.delete.own` | ✓ | | ✓ |
| `report.moderate` | ✓ | ✓ | |
| `post.vote` | ✓ | ✓ | ✓ |
| `post.flag` | ✓ | ✓ | ✓ |
| `comment.create` | ✓ | ✓ | ✓ |
| `comment.delete` (semua komentar) | ✓ | ✓ | |
| `comment.delete.own` | ✓ | | ✓ |
| `first_aid.use` | ✓ | ✓ | ✓ |
| `first_aid.manage` | ✓ | | |
| `stats.view` (milik sendiri) | ✓ | ✓ | ✓ |
| `stats.view_all` | ✓ | ✓ | |
| `user.manage` | ✓ | | |
| `role.manage` | ✓ | | |
| `permission.manage` | ✓ | | |

Admin memiliki seluruh permission, termasuk yang berakhiran `.own`.

## Endpoint dan permission yang dibutuhkan

| Endpoint | Permission |
|---|---|
| `POST /auth/register`, `/auth/verify-otp`, `/auth/resend-otp`, `/auth/login`, `/auth/google`, `/auth/refresh`, `/auth/forgot-password`, `PATCH /auth/password-recovery` | publik |
| `POST /auth/logout`, `GET /auth/me` | login |
| `GET/PATCH /me`, `/me/emergency-contacts`, `GET /me/reports` | login (data milik sendiri) |
| `GET /emergency-services/nearby`, `/emergency-services/nearest` | `service.view` |
| `GET /admin/services` | `service.edit` |
| `POST /admin/services` | `service.create` |
| `PUT /admin/services/:id` | `service.edit` |
| `DELETE /admin/services/:id` | `service.delete` |
| `POST /reports` | `report.create` |
| `PATCH /reports/:id` | `report.edit` atau `report.edit.own` (ABAC) |
| `DELETE /reports/:id` | `report.delete` atau `report.delete.own` (ABAC) |
| `GET /admin/reports`, `PATCH /admin/reports/:id/status` | `report.moderate` |
| `GET /community/feed`, `GET /community/posts/:id/comments` | `report.view` |
| `POST /community/posts/:id/vote` | `post.vote` |
| `POST /community/posts/:id/report` | `post.flag` |
| `POST /community/posts/:id/comments` | `comment.create` |
| `DELETE /community/comments/:id` | `comment.delete` atau `comment.delete.own` (ABAC) |
| `GET /stats/monthly` | `stats.view` (`scope=all` butuh `stats.view_all`) |
| `POST /first-aid/chat` | `first_aid.use` |
| `GET/POST/PUT/DELETE /first-aid/guides` | `first_aid.manage` |
| `/users`, `/users/:id`, `/users/:id/roles` | `user.manage` |
| `/roles`, `/roles/:id`, `/roles/:id/permissions` | `role.manage` |
| `/permissions` | `permission.manage` |

## Akun awal dari seeder

| Role | Email | Password |
|---|---|---|
| admin | `admin@sigap.id` | `admin123456` (atau `SEED_ADMIN_PASSWORD`) |
| moderator | `moderator@sigap.id` | `moderator123456` |
| user | `warga@sigap.id` | `warga123456` |

**Ganti password ini sebelum dipakai di luar uji coba.**
