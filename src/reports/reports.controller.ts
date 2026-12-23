import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../auth/jwt.strategy.js';
import { CaslAbilityFactory } from '../casl/casl-ability.factory.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { RequirePermissions } from '../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import {
  AdminReportsQueryDto,
  CreateReportDto,
  UpdateReportDto,
  UpdateReportStatusDto,
} from './dto/report.dto.js';
import { DeleteUploadOnErrorInterceptor } from './delete-upload-on-error.interceptor.js';
import { ReportsService } from './reports.service.js';
import { photoUploadOptions } from './upload.util.js';

/** Laporan kejadian: buat (warga), ubah/hapus (milik sendiri atau semua), moderasi (moderator/admin) */
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ReportsController {
  constructor(
    private readonly reportsService: ReportsService,
    private readonly casl: CaslAbilityFactory,
  ) {}

  /** Membuat laporan dengan foto (multipart/form-data, field file bernama `photo`) */
  @Post('reports')
  @RequirePermissions('report.create')
  @UseInterceptors(FileInterceptor('photo', photoUploadOptions), DeleteUploadOnErrorInterceptor)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateReportDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.reportsService.create(user.id, dto, file);
  }

  /** Mengubah laporan (ABAC: `report.edit` semua laporan, `report.edit.own` hanya milik sendiri) */
  @Patch('reports/:id')
  @RequirePermissions('report.edit')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReportDto,
  ) {
    return this.reportsService.update(id, dto, await this.casl.createForUser(user.id));
  }

  /** Menghapus laporan (ABAC: `report.delete` semua laporan, `report.delete.own` hanya milik sendiri) */
  @Delete('reports/:id')
  @RequirePermissions('report.delete')
  async remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reportsService.remove(id, await this.casl.createForUser(user.id));
  }

  @Get('admin/reports')
  @RequirePermissions('report.moderate')
  adminList(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AdminReportsQueryDto,
    @Req() req: Request,
  ) {
    return this.reportsService.adminList(user.id, req, query.status);
  }

  @Patch('admin/reports/:id/status')
  @RequirePermissions('report.moderate')
  setStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateReportStatusDto) {
    return this.reportsService.setStatus(id, dto.status);
  }
}
