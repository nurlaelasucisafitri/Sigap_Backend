import { SetMetadata } from '@nestjs/common';

// Key metadata yang dibaca oleh PermissionsGuard melalui Reflector
export const PERMISSIONS_KEY = 'permissions';

/**
 * Decorator `@RequirePermissions(...)` digunakan untuk mendeklarasikan permission
 * apa saja yang wajib dimiliki pengguna untuk mengakses sebuah endpoint.
 * Format nama permission: `<module>.<action>` (misal: `'report.create'`, `'service.edit'`, `'user.manage'`).
 * Catatan: decorator ini hanya menulis metadata, tidak menyimpan daftar role di kode.
 */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
