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
  UseGuards,
} from '@nestjs/common';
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
  chat(@Body() dto: ChatDto) {
    return this.firstAidService.chat(dto.message);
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
