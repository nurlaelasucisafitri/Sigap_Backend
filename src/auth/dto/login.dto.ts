import { IsNotEmpty, IsString } from 'class-validator';

/** Body login (POST /auth/login). `identifier` berisi nomor HP atau email. */
export class LoginDto {
  @IsString()
  @IsNotEmpty({ message: 'Nomor HP/email wajib diisi' })
  identifier: string;

  @IsString()
  @IsNotEmpty({ message: 'Password wajib diisi' })
  password: string;
}
