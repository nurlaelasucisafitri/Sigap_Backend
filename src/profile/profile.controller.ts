import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../auth/jwt.strategy.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { ReportsService } from '../reports/reports.service.js';
import { EmergencyContactDto, UpdateProfileDto } from './dto/profile.dto.js';
import { ProfileService } from './profile.service.js';

/**
 * Profil, kontak darurat, dan riwayat laporan MILIK SENDIRI.
 * Seluruh endpoint hanya butuh login: data yang dibaca/diubah selalu milik user di token,
 * sehingga tidak perlu permission tambahan.
 */
@Controller('me')
@UseGuards(JwtAuthGuard)
export class ProfileController {
  constructor(
    private readonly profileService: ProfileService,
    private readonly reportsService: ReportsService,
  ) {}

  @Get()
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.profileService.me(user.id);
  }

  @Patch()
  updateMe(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    return this.profileService.updateMe(user.id, dto);
  }

  @Get('emergency-contacts')
  listContacts(@CurrentUser() user: AuthenticatedUser) {
    return this.profileService.listContacts(user.id);
  }

  @Post('emergency-contacts')
  addContact(@CurrentUser() user: AuthenticatedUser, @Body() dto: EmergencyContactDto) {
    return this.profileService.addContact(user.id, dto);
  }

  @Put('emergency-contacts/:id')
  updateContact(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmergencyContactDto,
  ) {
    return this.profileService.updateContact(user.id, id, dto);
  }

  @Delete('emergency-contacts/:id')
  removeContact(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.profileService.removeContact(user.id, id);
  }

  @Get('reports')
  myReports(@CurrentUser() user: AuthenticatedUser, @Req() req: Request) {
    return this.reportsService.listMine(user.id, req);
  }
}
