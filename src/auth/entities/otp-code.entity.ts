import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

/**
 * Entity `OtpCode` memetakan tabel `otp_codes`: kode sekali pakai untuk verifikasi pendaftaran
 * dan pemulihan password. Yang disimpan hanya hash SHA-256 dari kodenya, bukan kode aslinya.
 * Satu user hanya punya satu kode aktif per tujuan (kode baru menimpa yang lama).
 */
@Entity('otp_codes')
@Unique(['userId', 'purpose'])
export class OtpCode {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  // 'register' atau 'reset_password'
  @Column({ type: 'varchar', length: 30 })
  purpose: string;

  @Column({ name: 'code_hash', type: 'varchar', length: 64 })
  codeHash: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  // Jumlah percobaan salah; dibatasi agar kode tidak bisa ditebak
  @Column({ type: 'int', default: 0 })
  attempts: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
