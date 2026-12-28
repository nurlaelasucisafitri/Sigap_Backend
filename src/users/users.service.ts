import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { DataSource, In, Repository } from 'typeorm';
import { ROLE_USER } from '../common/constants/rbac.constants.js';
import { normalizePhone } from '../common/utils/phone.util.js';
import { Role } from '../roles/entities/role.entity.js';
import { UserRole } from '../roles/entities/user-role.entity.js';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto.js';
import { User } from './entities/user.entity.js';
import { toUserView } from './user.view.js';

/** Layanan manajemen akun oleh admin (daftar, buat, ubah, nonaktifkan, tetapkan role) */
@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Role) private readonly roles: Repository<Role>,
    @InjectRepository(UserRole) private readonly userRoles: Repository<UserRole>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  private async roleNames(userId: string): Promise<string[]> {
    const rows = await this.userRoles.find({ where: { userId }, relations: { role: true } });
    return rows.map((row) => row.role.name).sort();
  }

  private async view(user: User) {
    return toUserView(user, await this.roleNames(user.id));
  }

  async findAll() {
    const all = await this.users.find({ order: { createdAt: 'DESC' } });
    return Promise.all(all.map((user) => this.view(user)));
  }

  /** Daftar akun warga (role user) beserta kontak darurat, untuk halaman verifikasi */
  findCitizens() {
    return this.dataSource.query(
      `SELECT u.id, u.full_name, u.phone AS phone_number, u.email, u.is_verified, u.is_active, u.created_at,
              c.name AS contact_name, c.phone AS contact_phone, c.relation AS contact_relation
         FROM users u
         JOIN user_roles ur ON ur.user_id = u.id
         JOIN roles r ON r.id = ur.role_id AND r.name = $1
         LEFT JOIN LATERAL (SELECT name, phone, relation FROM emergency_contacts
                             WHERE user_id = u.id ORDER BY created_at LIMIT 1) c ON true
        WHERE u.deleted_at IS NULL
        ORDER BY u.created_at DESC`,
      [ROLE_USER],
    );
  }

  async findOne(id: string) {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Pengguna tidak ditemukan');
    return this.view(user);
  }

  async create(dto: CreateUserDto) {
    const phone = dto.phone_number ? normalizePhone(dto.phone_number) : null;
    if (dto.phone_number && !phone) throw new BadRequestException('Nomor HP tidak valid');
    const email = dto.email ? dto.email.trim().toLowerCase() : null;
    if (!phone && !email) throw new BadRequestException('Nomor HP atau email wajib diisi');

    if (phone && (await this.users.exists({ where: { phone }, withDeleted: true }))) {
      throw new ConflictException('Nomor HP sudah terdaftar');
    }
    if (email && (await this.users.exists({ where: { email }, withDeleted: true }))) {
      throw new ConflictException('Email sudah terdaftar');
    }

    const roleNames = dto.role_names?.length ? dto.role_names : [ROLE_USER];
    const roles = await this.roles.find({ where: { name: In(roleNames) } });
    if (roles.length !== new Set(roleNames).size) {
      throw new BadRequestException('Ada role yang tidak dikenal');
    }

    const user = await this.dataSource.transaction(async (manager) => {
      const created = await manager.save(
        manager.create(User, {
          fullName: dto.full_name.trim(),
          phone,
          email,
          password: await argon2.hash(dto.password),
          isVerified: true, // akun yang dibuat admin langsung terverifikasi
        }),
      );
      await manager.save(roles.map((role) => manager.create(UserRole, { userId: created.id, roleId: role.id })));
      return created;
    });
    return this.view(user);
  }

  async update(id: string, dto: UpdateUserDto) {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Pengguna tidak ditemukan');

    if (dto.full_name !== undefined) user.fullName = dto.full_name.trim();
    if (dto.phone_number !== undefined) {
      const phone = normalizePhone(dto.phone_number);
      if (!phone) throw new BadRequestException('Nomor HP tidak valid');
      const owner = await this.users.findOne({ where: { phone }, withDeleted: true });
      if (owner && owner.id !== id) throw new ConflictException('Nomor HP sudah terdaftar');
      user.phone = phone;
    }
    if (dto.email !== undefined) {
      const email = dto.email.trim().toLowerCase();
      const owner = await this.users.findOne({ where: { email }, withDeleted: true });
      if (owner && owner.id !== id) throw new ConflictException('Email sudah terdaftar');
      user.email = email;
    }
    if (dto.is_active !== undefined) user.isActive = dto.is_active;
    if (dto.is_verified !== undefined) user.isVerified = dto.is_verified;
    if (dto.password !== undefined) user.password = await argon2.hash(dto.password);
    await this.users.save(user);
    return this.view(user);
  }

  /** Soft delete akun. Admin tidak boleh menghapus akunnya sendiri. */
  async remove(id: string, actorId: string) {
    if (id === actorId) throw new ForbiddenException('Anda tidak dapat menghapus akun sendiri');
    const result = await this.users.softDelete({ id });
    if (!result.affected) throw new NotFoundException('Pengguna tidak ditemukan');
    return null;
  }

  /** Mengganti seluruh role milik user dengan daftar baru */
  async setRoles(id: string, roleNames: string[]) {
    const user = await this.users.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Pengguna tidak ditemukan');
    const roles = await this.roles.find({ where: { name: In(roleNames) } });
    if (roles.length !== new Set(roleNames).size) {
      throw new BadRequestException('Ada role yang tidak dikenal');
    }
    await this.dataSource.transaction(async (manager) => {
      await manager.delete(UserRole, { userId: id });
      await manager.save(roles.map((role) => manager.create(UserRole, { userId: id, roleId: role.id })));
    });
    return this.view(user);
  }
}
