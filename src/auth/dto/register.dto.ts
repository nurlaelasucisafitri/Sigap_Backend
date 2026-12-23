import { Type } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

/** Kontak darurat yang boleh dikirim langsung saat mendaftar (opsional; bisa diisi nanti lewat /me/emergency-contacts) */
export class EmergencyContactInputDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama kontak darurat wajib diisi' })
  @MaxLength(150)
  name: string;

  @IsString()
  @IsNotEmpty({ message: 'Nomor HP kontak darurat wajib diisi' })
  phone_number: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  relation?: string;
}

/** Body request pendaftaran akun baru (POST /auth/register) */
export class RegisterDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama lengkap wajib diisi' })
  @MaxLength(150)
  full_name: string;

  @IsString()
  @IsNotEmpty({ message: 'Nomor HP wajib diisi' })
  phone_number: string;

  @IsOptional()
  @IsEmail({}, { message: 'Format email tidak valid' })
  email?: string;

  @IsString()
  @MinLength(8, { message: 'Password minimal 8 karakter' })
  @MaxLength(100)
  password: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => EmergencyContactInputDto)
  emergency_contact?: EmergencyContactInputDto;
}
