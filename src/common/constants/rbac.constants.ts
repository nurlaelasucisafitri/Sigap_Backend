/**
 * Konstanta RBAC (Role-Based Access Control) SIGAP.
 * File ini menjadi SUMBER KEBENARAN untuk seeder (`npm run seed`) dan pengujian:
 * daftar permission, daftar role, dan pemetaan role -> permission.
 * Saat aplikasi berjalan, hak akses dibaca dari DATABASE (tabel roles, permissions, role_permissions),
 * bukan dari file ini, sehingga dapat diubah admin tanpa mengubah kode.
 *
 * Format nama permission: `<module>.<action>` atau `<module>.<action>.own`
 * (akhiran `.own` = hanya berlaku untuk data milik sendiri, dicek dengan CASL/ABAC).
 */

// Nama role
export const ROLE_ADMIN = 'admin';
export const ROLE_MODERATOR = 'moderator';
export const ROLE_USER = 'user';

// Role bawaan sistem yang tidak boleh dihapus
export const SYSTEM_ROLES = [ROLE_ADMIN, ROLE_MODERATOR, ROLE_USER];

// Daftar seluruh permission beserta deskripsinya
export const PERMISSION_DEFINITIONS: { name: string; description: string }[] = [
  // Layanan darurat terdekat
  { name: 'service.view', description: 'Melihat layanan darurat terdekat' },
  { name: 'service.create', description: 'Menambah data layanan darurat' },
  { name: 'service.edit', description: 'Mengubah data layanan darurat (nomor, koordinat, verifikasi)' },
  { name: 'service.delete', description: 'Menonaktifkan/menghapus data layanan darurat' },
  // Laporan kejadian
  { name: 'report.view', description: 'Melihat feed dan berita laporan warga' },
  { name: 'report.create', description: 'Membuat laporan kejadian' },
  { name: 'report.edit', description: 'Mengubah laporan milik siapa saja' },
  { name: 'report.edit.own', description: 'Mengubah laporan milik sendiri' },
  { name: 'report.delete', description: 'Menghapus laporan milik siapa saja' },
  { name: 'report.delete.own', description: 'Menghapus laporan milik sendiri' },
  { name: 'report.moderate', description: 'Moderasi laporan (menerbitkan/menolak, melihat semua status)' },
  // Interaksi komunitas
  { name: 'post.vote', description: 'Memberi suara benar/hoax pada berita' },
  { name: 'post.flag', description: 'Melaporkan postingan bermasalah' },
  { name: 'comment.create', description: 'Menulis komentar' },
  { name: 'comment.delete', description: 'Menghapus komentar milik siapa saja' },
  { name: 'comment.delete.own', description: 'Menghapus komentar milik sendiri' },
  // Panduan P3K
  { name: 'first_aid.use', description: 'Menggunakan asisten P3K' },
  { name: 'first_aid.manage', description: 'Mengelola isi panduan P3K' },
  // Statistik
  { name: 'stats.view', description: 'Melihat statistik laporan milik sendiri' },
  { name: 'stats.view_all', description: 'Melihat statistik seluruh laporan' },
  // Manajemen akses
  { name: 'user.manage', description: 'Mengelola akun pengguna dan penetapan role' },
  { name: 'role.manage', description: 'Mengelola role dan permission-nya' },
  { name: 'permission.manage', description: 'Mengelola daftar permission' },
];

// Daftar nama saja, memudahkan pengecekan
export const ALL_PERMISSION_NAMES = PERMISSION_DEFINITIONS.map((p) => p.name);

// Deskripsi role
export const ROLE_DEFINITIONS: { name: string; description: string }[] = [
  { name: ROLE_ADMIN, description: 'Administrator: akses penuh ke seluruh fitur dan manajemen akses' },
  { name: ROLE_MODERATOR, description: 'Moderator: mengelola data layanan dan memoderasi laporan/komentar' },
  { name: ROLE_USER, description: 'Warga: pengguna aplikasi mobile SIGAP' },
];

// Pemetaan role -> permission (admin otomatis memiliki seluruhnya)
export const ROLE_PERMISSIONS: Record<string, string[]> = {
  [ROLE_ADMIN]: ALL_PERMISSION_NAMES,
  [ROLE_MODERATOR]: [
    'service.view', 'service.create', 'service.edit',
    'report.view', 'report.create', 'report.edit', 'report.delete', 'report.moderate',
    'post.vote', 'post.flag',
    'comment.create', 'comment.delete',
    'first_aid.use',
    'stats.view', 'stats.view_all',
  ],
  [ROLE_USER]: [
    'service.view',
    'report.view', 'report.create', 'report.edit.own', 'report.delete.own',
    'post.vote', 'post.flag',
    'comment.create', 'comment.delete.own',
    'first_aid.use',
    'stats.view',
  ],
};
