import { IsOptional, IsString } from 'class-validator';

/**
 * Body login/daftar dengan Google (POST /auth/google).
 * Aplikasi mengirim `id_token` (Android/iOS) atau `access_token` (web). Salah satunya wajib.
 * `link_password` dipakai untuk menghubungkan Google ke akun SIGAP yang emailnya sudah terdaftar.
 */
export class GoogleLoginDto {
  @IsOptional()
  @IsString()
  id_token?: string;

  @IsOptional()
  @IsString()
  access_token?: string;

  @IsOptional()
  @IsString()
  display_name?: string;

  @IsOptional()
  @IsString()
  link_password?: string;
}
