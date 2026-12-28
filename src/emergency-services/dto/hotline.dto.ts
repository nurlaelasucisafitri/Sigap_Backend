import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';

const CATEGORIES = ['all', 'police', 'fire', 'hospital', 'ambulance', 'disaster', 'sar'];

export class HotlineDto {
  @IsString()
  @IsNotEmpty({ message: 'Nomor wajib diisi' })
  @MaxLength(20)
  number: string;

  @IsString()
  @IsNotEmpty({ message: 'Nama layanan wajib diisi' })
  @MaxLength(150)
  name: string;

  @IsOptional()
  @IsIn(CATEGORIES)
  category?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  sort_order?: number;
}
