import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ServiceCategory } from '../../config/enum.js';

export const HOTLINE_CATEGORIES = [
  'all',
  'police',
  'fire',
  'hospital',
  'ambulance',
  'disaster',
  'sar',
] as const;

/** Query pencarian layanan terdekat (GET /emergency-services/nearby) */
export class NearbyQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  // Radius pencarian dalam kilometer
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(500)
  radius_km?: number;

  @IsOptional()
  @IsEnum(ServiceCategory, { message: 'Kategori layanan tidak dikenal' })
  category?: ServiceCategory;
}

/** Query layanan terdekat per kategori (GET /emergency-services/nearest) */
export class NearestQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(1000)
  radius_km?: number;
}

/** Body pembuatan layanan darurat oleh admin/moderator (POST /admin/services) */
export class CreateServiceDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama layanan wajib diisi' })
  @MaxLength(200)
  name: string;

  @IsEnum(ServiceCategory, { message: 'Kategori layanan tidak dikenal' })
  category: ServiceCategory;

  @IsString()
  @IsNotEmpty({ message: 'Nomor telepon wajib diisi' })
  @MaxLength(30)
  phone_number: string;

  @IsString()
  @IsNotEmpty({ message: 'Sumber data wajib diisi' })
  @MaxLength(255)
  source: string;

  @IsOptional() @IsString() @MaxLength(255) address?: string;
  @IsOptional() @IsString() @MaxLength(100) city?: string;
  @IsOptional() @IsString() @MaxLength(100) district?: string;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(-90) @Max(90) latitude?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(-180) @Max(180) longitude?: number;

  @IsOptional() @IsIn(['verified', 'approx', 'osm']) coord_quality?: string;
  @IsOptional() @IsBoolean() is_24h?: boolean;
  @IsOptional() @IsBoolean() phone_verified?: boolean;
  @IsOptional() @IsString() verified_at?: string;
  @IsOptional()
  @IsIn(['web_resmi', 'sudah_ditelepon', 'terverifikasi', 'belum_verifikasi', 'osm'])
  status_verifikasi?: string;
  @IsOptional() @IsString() note?: string;
  @IsOptional() @IsBoolean() is_active?: boolean;
}

/** Body pembaruan layanan darurat (PUT /admin/services/:id). Semua field opsional. */
export class UpdateServiceDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(200) name?: string;
  @IsOptional() @IsEnum(ServiceCategory) category?: ServiceCategory;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(30) phone_number?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(255) source?: string;
  @IsOptional() @IsString() @MaxLength(255) address?: string;
  @IsOptional() @IsString() @MaxLength(100) city?: string;
  @IsOptional() @IsString() @MaxLength(100) district?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(-90) @Max(90) latitude?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(-180) @Max(180) longitude?: number;
  @IsOptional() @IsIn(['verified', 'approx', 'osm']) coord_quality?: string;
  @IsOptional() @IsBoolean() is_24h?: boolean;
  @IsOptional() @IsBoolean() phone_verified?: boolean;
  @IsOptional() @IsString() verified_at?: string;
  @IsOptional()
  @IsIn(['web_resmi', 'sudah_ditelepon', 'terverifikasi', 'belum_verifikasi', 'osm'])
  status_verifikasi?: string;
  @IsOptional() @IsString() note?: string;
  @IsOptional() @IsBoolean() is_active?: boolean;
}

/** Body pembuatan nomor darurat nasional (POST /admin/national-hotlines) */
export class CreateHotlineDto {
  @IsString()
  @IsNotEmpty({ message: 'Nomor darurat nasional wajib diisi' })
  @MaxLength(20)
  number: string;

  @IsString()
  @IsNotEmpty({ message: 'Nama layanan nasional wajib diisi' })
  @MaxLength(150)
  name: string;

  @IsOptional()
  @IsIn(HOTLINE_CATEGORIES, { message: 'Kategori hotline nasional tidak dikenal' })
  category?: (typeof HOTLINE_CATEGORIES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Urutan tampil harus berupa bilangan bulat' })
  @Min(0, { message: 'Urutan tampil minimal 0' })
  sort_order?: number;
}

/** Body pembaruan nomor darurat nasional (PUT /admin/national-hotlines/:id). Semua field opsional. */
export class UpdateHotlineDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Nomor darurat nasional tidak boleh kosong' })
  @MaxLength(20)
  number?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Nama layanan nasional tidak boleh kosong' })
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsIn(HOTLINE_CATEGORIES, { message: 'Kategori hotline nasional tidak dikenal' })
  category?: (typeof HOTLINE_CATEGORIES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Urutan tampil harus berupa bilangan bulat' })
  @Min(0, { message: 'Urutan tampil minimal 0' })
  sort_order?: number;
}
