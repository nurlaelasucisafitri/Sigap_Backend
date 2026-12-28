import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { UserRole } from '../../roles/entities/user-role.entity.js';
import { EmergencyContact } from '../../profile/entities/emergency-contact.entity.js';

/**
 * Entity `User` memetakan tabel `users`: akun warga, moderator, maupun admin SIGAP.
 * - Nomor HP dan email boleh kosong salah satunya (akun Google tidak punya nomor HP),
 *   tetapi jika diisi harus unik.
 * - `password` tidak ikut terambil secara default (`select: false`) demi keamanan.
 * - Penghapusan memakai soft delete (`deleted_at`).
 */
@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'full_name', type: 'varchar', length: 150 })
  fullName: string;

  // Nomor HP format internasional, misal +6281234567890
  @Column({ type: 'varchar', length: 20, unique: true, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 150, unique: true, nullable: true })
  email: string | null;

  // Hash password (argon2). Tidak ikut terambil kecuali diminta lewat addSelect
  @Column({ type: 'varchar', length: 255, select: false })
  password: string;

  // Akun terverifikasi setelah OTP benar (atau langsung untuk akun Google)
  @Column({ name: 'is_verified', type: 'boolean', default: false })
  isVerified: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  // ID unik akun Google (klaim `sub`), kosong untuk akun yang mendaftar biasa
  @Column({
    name: 'google_sub',
    type: 'varchar',
    length: 64,
    unique: true,
    nullable: true,
  })
  googleSub: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @Column({ name: 'birth_date', type: 'date', nullable: true })
  birthDate: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  gender: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @OneToMany(() => UserRole, (userRole) => userRole.user)
  userRoles: Relation<UserRole[]>;

  @OneToMany(() => EmergencyContact, (contact) => contact.user)
  emergencyContacts: Relation<EmergencyContact[]>;
}
