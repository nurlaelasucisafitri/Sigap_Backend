import { Injectable } from '@nestjs/common';

/** Service dasar aplikasi: informasi singkat untuk pengecekan server (health check) */
@Injectable()
export class AppService {
  getStatus() {
    return {
      name: 'SIGAP API',
      description: 'Sistem Informasi Pelaporan Kejadian Darurat untuk Mendukung Pelayanan Publik',
      status: 'ok',
    };
  }
}
