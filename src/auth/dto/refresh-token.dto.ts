import { IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/** Body penukaran refresh token menjadi access token baru (POST /auth/refresh) */
export class RefreshTokenDto {
  @IsString()
  @IsNotEmpty({ message: 'refresh_token wajib diisi' })
  refresh_token: string;
}

/** Body permintaan kode OTP pemulihan password (POST /auth/forgot-password) */
export class ForgotPasswordDto {
  @IsString()
  @IsNotEmpty({ message: 'Nomor HP/email wajib diisi' })
  identifier: string;
}

/** Body pengaturan password baru memakai kode OTP (PATCH /auth/password-recovery) */
export class PasswordRecoveryDto {
  @IsString()
  @IsNotEmpty({ message: 'Nomor HP/email wajib diisi' })
  identifier: string;

  @IsString()
  @MinLength(6)
  @MaxLength(6)
  otp_code: string;

  @IsString()
  @MinLength(8, { message: 'Password minimal 8 karakter' })
  @MaxLength(100)
  new_password: string;
}

/** Body logout: refresh token yang akan dicabut (opsional; jika kosong semua sesi dicabut) */
export class LogoutDto {
  @IsOptional()
  @IsString()
  refresh_token?: string;
}
