import { IsIn, IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';

/** Body verifikasi kode OTP pendaftaran (POST /auth/verify-otp) */
export class VerifyOtpDto {
  @IsString()
  @IsNotEmpty({ message: 'Nomor HP wajib diisi' })
  phone_number: string;

  @IsString()
  @Length(6, 6, { message: 'Kode OTP harus 6 digit' })
  otp_code: string;
}

/** Body kirim ulang kode OTP (POST /auth/resend-otp) */
export class ResendOtpDto {
  @IsString()
  @IsNotEmpty({ message: 'Nomor HP wajib diisi' })
  phone_number: string;

  // Kanal pengiriman. Saat ini belum ada gateway SMS/WhatsApp/email sungguhan (lihat OTP_DEV_MODE)
  @IsOptional()
  @IsIn(['sms', 'whatsapp', 'email'])
  channel?: 'sms' | 'whatsapp' | 'email';
}
