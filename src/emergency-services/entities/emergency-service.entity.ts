import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Entity `EmergencyService` memetakan tabel `emergency_services`:
 * daftar layanan darurat (polisi, damkar, rumah sakit, PMI, BPBD, SAR) beserta koordinatnya.
 * Data awal berasal dari file seed `data/emergency_services.seed.json`.
 */
@Entity('emergency_services')
export class EmergencyService {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // ID dari file seed (misal rs_kota_kardinah); dipakai agar seed bisa dijalankan berulang kali
  @Index({ unique: true })
  @Column({ name: 'ext_id', type: 'varchar', length: 100, nullable: true })
  extId: string | null;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  // Nilai: police | fire | hospital | ambulance | disaster | sar
  @Index()
  @Column({ type: 'varchar', length: 30 })
  category: string;

  // Nomor telepon layanan. Hanya ditampilkan ke pengguna jika `phone_verified` bernilai true
  @Column({ type: 'varchar', length: 30, default: '' })
  phone: string;

  @Column({ name: 'phone_verified', type: 'boolean', default: false })
  phoneVerified: boolean;

  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  // Kota/kabupaten
  @Column({ type: 'varchar', length: 100, nullable: true })
  city: string | null;

  // Kecamatan
  @Column({ type: 'varchar', length: 100, nullable: true })
  district: string | null;

  @Column({ type: 'double precision', nullable: true })
  latitude: number | null;

  @Column({ type: 'double precision', nullable: true })
  longitude: number | null;

  // Kualitas koordinat: verified | approx (perkiraan tingkat kecamatan) | osm
  @Column({ name: 'coord_quality', type: 'varchar', length: 20, nullable: true })
  coordQuality: string | null;

  @Column({ name: 'is_24h', type: 'boolean', default: false })
  is24h: boolean;

  // Sumber data nomor/lokasi (untuk penelusuran ke dosen)
  @Column({ type: 'varchar', length: 255, default: 'seed' })
  source: string;

  @Column({ name: 'verified_at', type: 'date', nullable: true })
  verifiedAt: string | null;

  @Column({
    name: 'status_verifikasi',
    type: 'varchar',
    length: 30,
    default: 'belum_verifikasi',
  })
  statusVerifikasi: string;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
