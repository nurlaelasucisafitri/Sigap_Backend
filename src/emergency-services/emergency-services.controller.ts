import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RequirePermissions } from '../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import {
  CreateHotlineDto,
  CreateServiceDto,
  NearbyQueryDto,
  NearestQueryDto,
  UpdateHotlineDto,
  UpdateServiceDto,
} from './dto/service.dto.js';
import { EmergencyServicesService } from './emergency-services.service.js';

/** Layanan darurat terdekat (pengguna) dan pengelolaan data layanan (admin/moderator) */
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class EmergencyServicesController {
  constructor(private readonly service: EmergencyServicesService) {}

  @Get('emergency-services/nearby')
  @RequirePermissions('service.view')
  nearby(@Query() query: NearbyQueryDto) {
    return this.service.nearby(query);
  }

  @Get('emergency-services/nearest')
  @RequirePermissions('service.view')
  nearest(@Query() query: NearestQueryDto) {
    return this.service.nearest(query);
  }

  @Get('admin/services')
  @RequirePermissions('service.edit')
  adminList() {
    return this.service.adminList();
  }

  @Post('admin/services')
  @RequirePermissions('service.create')
  create(@Body() dto: CreateServiceDto) {
    return this.service.create(dto);
  }

  @Put('admin/services/:id')
  @RequirePermissions('service.edit')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateServiceDto) {
    return this.service.update(id, dto);
  }

  @Delete('admin/services/:id')
  @RequirePermissions('service.delete')
  deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('soft_delete') softDelete?: string,
  ) {
    return this.service.deactivate(id, softDelete === 'true');
  }

  @Get('admin/national-hotlines')
  @RequirePermissions('service.view')
  listHotlines() {
    return this.service.listHotlines();
  }

  @Post('admin/national-hotlines')
  @RequirePermissions('service.create')
  createHotline(@Body() dto: CreateHotlineDto) {
    return this.service.createHotline(dto);
  }

  @Put('admin/national-hotlines/:id')
  @RequirePermissions('service.edit')
  updateHotline(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateHotlineDto) {
    return this.service.updateHotline(id, dto);
  }

  @Delete('admin/national-hotlines/:id')
  @RequirePermissions('service.delete')
  deleteHotline(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteHotline(id);
  }
}
