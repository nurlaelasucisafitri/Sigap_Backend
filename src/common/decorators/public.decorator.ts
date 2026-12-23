import { SetMetadata } from '@nestjs/common';

// Key metadata yang dibaca oleh JwtAuthGuard untuk mengecek apakah route bersifat publik
export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Decorator `@Public()` menandai endpoint atau controller agar dapat diakses
 * tanpa perlu mengirimkan JWT token (misalnya /auth/login dan /auth/register).
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
