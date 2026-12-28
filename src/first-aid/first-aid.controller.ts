import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RequirePermissions } from '../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { ChatDto, CreateGuideDto, UpdateGuideDto } from './dto/first-aid.dto.js';
import { FirstAidService } from './first-aid.service.js';

/** Asisten P3K (pengguna) dan pengelolaan isi panduan (admin) */
@Controller('first-aid')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class FirstAidController {
  constructor(private readonly firstAidService: FirstAidService) {}

  @Post('chat')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('first_aid.use')
  @UseInterceptors(FileInterceptor('image', { limits: { fileSize: 4 * 1024 * 1024 } }))
  chat(@Body() dto: ChatDto, @UploadedFile() file?: Express.Multer.File) {
    let image: { mimeType: string; data: Buffer } | undefined;
    if (file) {
      const jpeg = file.buffer[0] === 0xff && file.buffer[1] === 0xd8;
      const png = file.buffer[0] === 0x89 && file.buffer[1] === 0x50;
      if (!jpeg && !png) throw new BadRequestException('Foto harus JPEG atau PNG.');
      image = { mimeType: jpeg ? 'image/jpeg' : 'image/png', data: file.buffer };
    }
    return this.firstAidService.chat(dto.message, dto.history, image);
  }

  @Get('guides')
  @RequirePermissions('first_aid.manage')
  list() {
    return this.firstAidService.list();
  }

  @Post('guides')
  @RequirePermissions('first_aid.manage')
  create(@Body() dto: CreateGuideDto) {
    return this.firstAidService.create(dto);
  }

  @Put('guides/:id')
  @RequirePermissions('first_aid.manage')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateGuideDto) {
    return this.firstAidService.update(id, dto);
  }

  @Delete('guides/:id')
  @RequirePermissions('first_aid.manage')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.firstAidService.remove(id);
  }
}
