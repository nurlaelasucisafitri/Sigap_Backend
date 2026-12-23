import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreatePermissionDto, UpdatePermissionDto } from './dto/permission.dto.js';
import { Permission } from './entities/permission.entity.js';

const view = (p: Permission) => ({
  id: p.id,
  name: p.name,
  description: p.description,
  is_active: p.isActive,
});

/** Layanan manajemen daftar permission (khusus admin) */
@Injectable()
export class PermissionsService {
  constructor(@InjectRepository(Permission) private readonly permissions: Repository<Permission>) {}

  async findAll() {
    return (await this.permissions.find({ order: { name: 'ASC' } })).map(view);
  }

  async findOne(id: string) {
    const permission = await this.permissions.findOne({ where: { id } });
    if (!permission) throw new NotFoundException('Permission tidak ditemukan');
    return view(permission);
  }

  async create(dto: CreatePermissionDto) {
    if (await this.permissions.exists({ where: { name: dto.name } })) {
      throw new ConflictException('Nama permission sudah ada');
    }
    return view(
      await this.permissions.save(
        this.permissions.create({ name: dto.name, description: dto.description ?? null }),
      ),
    );
  }

  async update(id: string, dto: UpdatePermissionDto) {
    const permission = await this.permissions.findOne({ where: { id } });
    if (!permission) throw new NotFoundException('Permission tidak ditemukan');
    if (dto.description !== undefined) permission.description = dto.description;
    if (dto.is_active !== undefined) permission.isActive = dto.is_active;
    return view(await this.permissions.save(permission));
  }

  async remove(id: string) {
    const result = await this.permissions.delete({ id });
    if (!result.affected) throw new NotFoundException('Permission tidak ditemukan');
    return null;
  }
}
