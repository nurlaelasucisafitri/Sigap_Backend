import { IsDateString, IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** Body pembaruan profil sendiri (PATCH /me) */
export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Nama tidak boleh kosong' })
  @MaxLength(150)
  full_name?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Format email tidak valid' })
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;

  @IsOptional()
  @IsDateString()
  birth_date?: string;

  @IsOptional()
  @IsIn(['Pria', 'Wanita'])
  gender?: string;
}

/** Body kontak darurat (POST /me/emergency-contacts dan PUT /me/emergency-contacts/:id) */
export class EmergencyContactDto {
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
