import { Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, ParseUUIDPipe, Post, Put, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RequirePermissions } from '../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { HotlineDto } from './dto/hotline.dto.js';
import { NationalHotline } from './entities/national-hotline.entity.js';

/** CRUD nomor darurat nasional untuk dashboard admin */
@Controller('admin/national-hotlines')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class NationalHotlinesController {
  constructor(@InjectRepository(NationalHotline) private readonly repo: Repository<NationalHotline>) {}

  private view(h: NationalHotline) {
    return { id: h.id, number: h.number, name: h.name, category: h.category, description: h.description, sort_order: h.sortOrder };
  }

  private async save(entity: NationalHotline, dto: HotlineDto) {
    const owner = await this.repo.findOne({ where: { number: dto.number.trim() } });
    if (owner && owner.id !== entity.id) throw new ConflictException('Nomor sudah terdaftar');
    entity.number = dto.number.trim();
    entity.name = dto.name.trim();
    entity.category = dto.category ?? 'all';
    entity.description = dto.description?.trim() || null;
    entity.sortOrder = dto.sort_order ?? 0;
    return this.view(await this.repo.save(entity));
  }

  private async find(id: string) {
    const item = await this.repo.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Hotline tidak ditemukan');
    return item;
  }

  @Get()
  @RequirePermissions('service.edit')
  async list() {
    return (await this.repo.find({ order: { sortOrder: 'ASC' } })).map((h) => this.view(h));
  }

  @Post()
  @RequirePermissions('service.create')
  create(@Body() dto: HotlineDto) {
    return this.save(this.repo.create(), dto);
  }

  @Put(':id')
  @RequirePermissions('service.edit')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: HotlineDto) {
    return this.save(await this.find(id), dto);
  }

  @Delete(':id')
  @RequirePermissions('service.delete')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.repo.remove(await this.find(id));
    return null;
  }
}
