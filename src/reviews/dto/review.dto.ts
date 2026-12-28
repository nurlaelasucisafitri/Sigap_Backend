import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Body pengiriman ulasan aplikasi oleh pengguna (POST /reviews) */
export class CreateReviewDto {
  @IsString()
  @IsNotEmpty({ message: 'Fitur ulasan wajib diisi' })
  @MaxLength(50)
  feature: string;

  @Type(() => Number)
  @IsInt({ message: 'Rating harus berupa angka 1-5' })
  @Min(1, { message: 'Rating minimal 1' })
  @Max(5, { message: 'Rating maksimal 5' })
  rating: number;

  @IsString()
  @IsNotEmpty({ message: 'Isi ulasan wajib diisi' })
  @MaxLength(2000, { message: 'Ulasan maksimal 2000 karakter' })
  content: string;
}

/** Query filter daftar ulasan admin (GET /admin/reviews) */
export class AdminReviewsQueryDto {
  @IsOptional()
  @IsIn(['positif', 'netral', 'negatif'], {
    message: "Sentiment harus 'positif', 'netral', atau 'negatif'",
  })
  sentiment?: 'positif' | 'netral' | 'negatif';

  @IsOptional()
  @Transform(({ obj }: { obj: Record<string, unknown> }) => {
    const raw = obj.needs_attention;
    if (raw === undefined || raw === null || raw === '') return undefined;
    if (typeof raw === 'boolean') return raw;
    if (typeof raw === 'string') {
      const lower = raw.toLowerCase();
      if (lower === 'true' || lower === '1') return true;
      if (lower === 'false' || lower === '0') return false;
    }
    return raw;
  })
  @IsBoolean()
  needs_attention?: boolean;
}
