import { Global, Module } from '@nestjs/common';
import { PermissionsGuard } from './guards/permissions.guard.js';

/**
 * Module umum yang menyediakan komponen lintas fitur (PermissionsGuard).
 * Bersifat @Global agar dapat dipakai di semua module tanpa impor berulang.
 */
@Global()
@Module({
  providers: [PermissionsGuard],
  exports: [PermissionsGuard],
})
export class CommonModule {}
