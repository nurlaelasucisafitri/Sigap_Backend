import { IsArray, IsBoolean, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

/** Body pembuatan role baru (POST /roles) */
export class CreateRoleDto {
  @IsString()
  @Matches(/^[a-z_]+$/, { message: 'Nama role hanya huruf kecil dan garis bawah' })
  @MaxLength(50)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}

/** Body pembaruan role (PUT /roles/:id) */
export class UpdateRoleDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

/** Body penetapan permission sebuah role (PUT /roles/:id/permissions): menggantikan daftar sebelumnya */
export class SetRolePermissionsDto {
  @IsArray()
  @IsString({ each: true })
  permission_names: string[];
}
