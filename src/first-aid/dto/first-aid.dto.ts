import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';

/** Body pertanyaan ke asisten P3K (POST /first-aid/chat) */
export class ChatDto {
  @IsString()
  @MinLength(3, { message: 'Tuliskan kondisi korban (minimal 3 huruf).' })
  @MaxLength(500)
  message: string;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  history?: string;
}

/** Satu langkah panduan */
export class GuideStepDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description: string;
}

/** Body pembuatan panduan P3K oleh admin (POST /first-aid/guides) */
export class CreateGuideDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  topic: string;

  @IsArray()
  @IsString({ each: true })
  keywords: string[];

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => GuideStepDto)
  steps: GuideStepDto[];

  @IsOptional()
  @IsBoolean()
  is_default?: boolean;

  @IsOptional()
  @IsInt()
  sort_order?: number;
}

/** Body pembaruan panduan P3K (PUT /first-aid/guides/:id) */
export class UpdateGuideDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(150) topic?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  keywords?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => GuideStepDto)
  steps?: GuideStepDto[];

  @IsOptional() @IsBoolean() is_default?: boolean;
  @IsOptional() @IsInt() sort_order?: number;
}
