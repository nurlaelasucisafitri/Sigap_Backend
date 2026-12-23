import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { ROLE_ADMIN, SYSTEM_ROLES } from '../common/constants/rbac.constants.js';
import { Permission } from '../permissions/entities/permission.entity.js';
import { RolePermission } from '../permissions/entities/role-permission.entity.js';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto.js';
import { Role } from './entities/role.entity.js';

const view = (role: Role, permissions: string[] = []) => ({
  id: role.id,
  name: role.name,
  description: role.description,
  is_active: role.isActive,
  permissions,
});

/** Layanan manajemen role dan permission yang dimilikinya (khusus admin) */
@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role) private readonly roles: Repository<Role>,
    @InjectRepository(Permission) private readonly permissions: Repository<Permission>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  private async permissionNames(roleId: string): Promise<string[]> {
    const rows = await this.dataSource.getRepository(RolePermission).find({
      where: { roleId },
      relations: { permission: true },
    });
    return rows.map((row) => row.permission.name).sort();
  }

  async findAll() {
    const all = await this.roles.find({ order: { name: 'ASC' } });
    return Promise.all(all.map(async (role) => view(role, await this.permissionNames(role.id))));
  }

  async findOne(id: string) {
    const role = await this.roles.findOne({ where: { id } });
    if (!role) throw new NotFoundException('Role tidak ditemukan');
    return view(role, await this.permissionNames(role.id));
  }

  async create(dto: CreateRoleDto) {
    if (await this.roles.exists({ where: { name: dto.name } })) {
      throw new ConflictException('Nama role sudah ada');
    }
    const role = await this.roles.save(
      this.roles.create({ name: dto.name, description: dto.description ?? null }),
    );
    return view(role);
  }

  async update(id: string, dto: UpdateRoleDto) {
    const role = await this.roles.findOne({ where: { id } });
    if (!role) throw new NotFoundException('Role tidak ditemukan');
    if (role.name === ROLE_ADMIN && dto.is_active === false) {
      throw new ForbiddenException('Role admin tidak boleh dinonaktifkan');
    }
    if (dto.description !== undefined) role.description = dto.description;
    if (dto.is_active !== undefined) role.isActive = dto.is_active;
    await this.roles.save(role);
    return view(role, await this.permissionNames(role.id));
  }

  async remove(id: string) {
    const role = await this.roles.findOne({ where: { id } });
    if (!role) throw new NotFoundException('Role tidak ditemukan');
    if (SYSTEM_ROLES.includes(role.name)) {
      throw new ForbiddenException('Role bawaan sistem tidak boleh dihapus');
    }
    await this.roles.delete({ id });
    return null;
  }

  /** Mengganti seluruh permission milik sebuah role */
  async setPermissions(id: string, permissionNames: string[]) {
    const role = await this.roles.findOne({ where: { id } });
    if (!role) throw new NotFoundException('Role tidak ditemukan');
    const permissions = await this.permissions.find({ where: { name: In(permissionNames) } });
    if (permissions.length !== new Set(permissionNames).size) {
      throw new BadRequestException('Ada permission yang tidak dikenal');
    }
    await this.dataSource.transaction(async (manager) => {
      await manager.delete(RolePermission, { roleId: id });
      await manager.save(
        permissions.map((permission) =>
          manager.create(RolePermission, { roleId: id, permissionId: permission.id }),
        ),
      );
    });
    return view(role, await this.permissionNames(id));
  }
}
