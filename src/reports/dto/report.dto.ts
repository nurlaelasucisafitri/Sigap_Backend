import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ReportCategory, ReportStatus } from '../../config/enum.js';

/**
 * Body pembuatan laporan (POST /reports, multipart/form-data).
 * Semua nilai tiba sebagai teks dari form, sehingga angka diubah lewat @Type dan
 * boolean `is_anonymous` diurai manual (string "false" tidak boleh dianggap true).
 */
export class CreateReportDto {
  @IsEnum(ReportCategory, { message: 'Kategori laporan tidak dikenal' })
  category: ReportCategory;

  @IsString()
  @IsNotEmpty({ message: 'Deskripsi kejadian wajib diisi' })
  @MaxLength(300, { message: 'Deskripsi maksimal 300 karakter' })
  description: string;

  @Type(() => Number)
  @IsNumber({}, { message: 'Latitude tidak valid' })
  @Min(-90)
  @Max(90)
  latitude: number;

  @Type(() => Number)
  @IsNumber({}, { message: 'Longitude tidak valid' })
  @Min(-180)
  @Max(180)
  longitude: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;

  // Akurasi GPS (meter); boleh kosong
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  accuracy?: number;

  @IsOptional()
  @Transform(({ obj }: { obj: Record<string, unknown> }) => {
    const raw = obj.is_anonymous;
    return raw === true || String(raw).toLowerCase() === 'true' || raw === '1';
  })
  @IsBoolean()
  is_anonymous?: boolean;
}

/** Body pengubahan laporan (PATCH /reports/:id): hanya kategori, deskripsi, dan alamat */
export class UpdateReportDto {
  @IsOptional()
  @IsEnum(ReportCategory, { message: 'Kategori laporan tidak dikenal' })
  category?: ReportCategory;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(300, { message: 'Deskripsi maksimal 300 karakter' })
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;
}

/** Body perubahan status moderasi (PATCH /admin/reports/:id/status) */
export class UpdateReportStatusDto {
  @IsIn(Object.values(ReportStatus), {
    message: "Status harus 'pending_verification', 'published', atau 'rejected'.",
  })
  status: ReportStatus;
}

/** Query daftar laporan untuk moderator (GET /admin/reports) */
export class AdminReportsQueryDto {
  @IsOptional()
  @IsIn(Object.values(ReportStatus))
  status?: ReportStatus;
}
