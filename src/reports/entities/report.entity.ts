import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

/**
 * Entity `Report` memetakan tabel `reports`: laporan kejadian darurat dari warga
 * (sekaligus menjadi "berita" di feed komunitas). Foto diambil langsung dari kamera aplikasi.
 * `author_id` dipakai oleh aturan ABAC "milik sendiri" (`report.edit.own`, `report.delete.own`).
 */
@Entity('reports')
export class Report {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'author_id', type: 'uuid' })
  authorId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'author_id' })
  author: Relation<User>;

  @Column({ type: 'varchar', length: 30 })
  category: string;

  @Column({ type: 'varchar', length: 300 })
  description: string;

  @Column({ type: 'double precision' })
  latitude: number;

  @Column({ type: 'double precision' })
  longitude: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  // Akurasi GPS dalam meter saat foto diambil
  @Column({ type: 'double precision', nullable: true })
  accuracy: number | null;

  // Jika true, nama pelapor disamarkan menjadi "Anonim" di feed
  @Column({ name: 'is_anonymous', type: 'boolean', default: false })
  isAnonymous: boolean;

  // Nama file foto di folder uploads
  @Column({ type: 'varchar', length: 255 })
  photo: string;

  // pending_verification | published | rejected
  @Index()
  @Column({ type: 'varchar', length: 30, default: 'pending_verification' })
  status: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
