import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { RolePermission } from '../../permissions/entities/role-permission.entity.js';
import { UserRole } from './user-role.entity.js';

/**
 * Entity `Role` memetakan tabel `roles` (admin, moderator, user).
 * Role hanyalah kumpulan permission; hak akses tidak ditulis di kode melainkan di database.
 */
@Entity('roles')
export class Role {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 50, unique: true })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => RolePermission, (rp) => rp.role)
  rolePermissions: Relation<RolePermission[]>;

  @OneToMany(() => UserRole, (ur) => ur.role)
  userRoles: Relation<UserRole[]>;
}
