import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** Satu langkah dalam panduan P3K */
export interface FirstAidStep {
  title: string;
  description: string;
}

/**
 * Entity `FirstAidGuide` memetakan tabel `first_aid_guides`: panduan pertolongan pertama (P3K).
 * Asisten P3K SIGAP bekerja dengan ATURAN KATA KUNCI (bukan AI): pesan pengguna dicocokkan
 * dengan `keywords`; jika tidak ada yang cocok dipakai panduan berstatus `is_default`.
 * Isi panduan bisa diedit admin tanpa mengubah kode. Data awal dari `data/first_aid.seed.json`.
 */
@Entity('first_aid_guides')
export class FirstAidGuide {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  topic: string;

  // Daftar kata kunci (huruf kecil), disimpan sebagai jsonb
  @Column({ type: 'jsonb', default: () => "'[]'" })
  keywords: string[];

  // Langkah-langkah panduan, disimpan sebagai jsonb
  @Column({ type: 'jsonb', default: () => "'[]'" })
  steps: FirstAidStep[];

  // Panduan umum yang dipakai bila tidak ada kata kunci yang cocok
  @Column({ name: 'is_default', type: 'boolean', default: false })
  isDefault: boolean;

  // Urutan pencocokan (kecil = diperiksa lebih dulu)
  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
