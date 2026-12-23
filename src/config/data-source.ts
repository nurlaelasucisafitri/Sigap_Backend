import { config } from 'dotenv';
import { DataSource } from 'typeorm';

// Membaca variabel environment dari file .env ke process.env
config();

/**
 * Konfigurasi TypeORM DataSource mandiri yang digunakan oleh TypeORM CLI
 * (misalnya saat menjalankan perintah generate, run, atau revert migration)
 * dan oleh script seed (`npm run seed`).
 */
export default new DataSource({
  // Jenis database yang digunakan
  type: 'postgres',
  // Kredensial dan alamat server PostgreSQL dari environment variable
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME || '',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_DATABASE || '',

  // Lokasi file entity hasil kompilasi TypeScript (di folder dist/)
  entities: ['dist/**/*.entity.js'],

  // Lokasi file migrasi hasil kompilasi TypeScript yang akan dijalankan CLI
  migrations: ['dist/migrations/*.js'],

  // Dinonaktifkan agar perubahan skema tabel hanya dilakukan lewat file migrasi
  synchronize: false,
});
