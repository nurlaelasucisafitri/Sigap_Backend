import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Body pembuatan akun oleh admin (POST /users). Salah satu dari nomor HP atau email wajib diisi. */
export class CreateUserDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama lengkap wajib diisi' })
  @MaxLength(150)
  full_name: string;

  @IsOptional()
  @IsString()
  phone_number?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Format email tidak valid' })
  email?: string;

  @IsString()
  @MinLength(8, { message: 'Password minimal 8 karakter' })
  @MaxLength(100)
  password: string;

  // Nama role yang diberikan; jika kosong otomatis 'user'
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  role_names?: string[];
}

/** Body pembaruan akun oleh admin (PUT /users/:id). Semua field opsional. */
export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  full_name?: string;

  @IsOptional()
  @IsString()
  phone_number?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Format email tidak valid' })
  email?: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsBoolean()
  is_verified?: boolean;

  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'Password minimal 8 karakter' })
  @MaxLength(100)
  password?: string;
}

/** Body penetapan role user (PUT /users/:id/roles): daftar role menggantikan role sebelumnya */
export class SetUserRolesDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Minimal satu role harus dipilih' })
  @IsString({ each: true })
  role_names: string[];
}
