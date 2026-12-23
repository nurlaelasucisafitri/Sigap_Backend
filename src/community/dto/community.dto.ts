import { Type } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Query feed komunitas (GET /community/feed) */
export class FeedQueryDto {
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
  @Min(1)
  @Max(50)
  limit?: number;
}

/** Body suara pada berita: 'up', 'down', atau 'none' (membatalkan suara) */
export class VoteDto {
  @IsIn(['up', 'down', 'none'], { message: "Nilai suara harus 'up', 'down', atau 'none'." })
  value: 'up' | 'down' | 'none';
}

/** Body melaporkan postingan bermasalah */
export class FlagDto {
  @IsString()
  @IsNotEmpty({ message: 'Alasan laporan wajib diisi (maks. 100 karakter).' })
  @MaxLength(100, { message: 'Alasan laporan wajib diisi (maks. 100 karakter).' })
  reason: string;
}

/** Body komentar baru */
export class CommentDto {
  @IsString()
  @IsNotEmpty({ message: 'Komentar wajib diisi (maks. 300 karakter).' })
  @MaxLength(300, { message: 'Komentar wajib diisi (maks. 300 karakter).' })
  text: string;
}
