import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Entity `NationalHotline` memetakan tabel `national_hotlines`:
 * nomor darurat nasional (110, 112, 113, 115, 118, 119) yang selalu bisa ditampilkan
 * sebagai cadangan ketika GPS mati atau layanan terdekat belum tersedia.
 */
@Entity('national_hotlines')
export class NationalHotline {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20, unique: true })
  number: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  // all | police | fire | hospital | ambulance | sar
  @Column({ type: 'varchar', length: 30, default: 'all' })
  category: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  // Urutan tampil (kecil = lebih atas)
  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder: number;
}
