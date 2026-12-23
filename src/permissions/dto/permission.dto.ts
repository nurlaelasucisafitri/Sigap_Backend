import { IsBoolean, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

/** Body pembuatan permission baru (POST /permissions) */
export class CreatePermissionDto {
  // Format: <module>.<action> atau <module>.<action>.own
  @IsString()
  @Matches(/^[a-z_]+\.[a-z_]+(\.own)?$/, {
    message: 'Nama permission harus berformat <module>.<action> atau <module>.<action>.own',
  })
  @MaxLength(100)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}

/** Body pembaruan permission (PUT /permissions/:id) */
export class UpdatePermissionDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  description?: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
