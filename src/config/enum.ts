/**
 * Kumpulan enum/konstanta nilai tetap yang dipakai di beberapa modul.
 * Disimpan sebagai `varchar` di database (bukan tipe ENUM PostgreSQL) agar mudah diubah lewat migrasi.
 */

/** Kategori layanan darurat (polisi, damkar, rumah sakit, PMI/ambulans, BPBD, SAR) */
export enum ServiceCategory {
  POLICE = 'police',
  FIRE = 'fire',
  HOSPITAL = 'hospital',
  AMBULANCE = 'ambulance', // PMI / ambulans
  DISASTER = 'disaster', // BPBD
  SAR = 'sar', // Basarnas
}

/** Kategori kejadian yang dapat dilaporkan warga */
export enum ReportCategory {
  KECELAKAAN = 'Kecelakaan',
  KEBAKARAN = 'Kebakaran',
  BENCANA_ALAM = 'Bencana Alam',
  MEDIS_DARURAT = 'Medis Darurat',
  KRIMINALITAS = 'Kriminalitas',
  LAINNYA = 'Lainnya',
}

/** Status moderasi sebuah laporan */
export enum ReportStatus {
  PENDING_VERIFICATION = 'pending_verification',
  PUBLISHED = 'published',
  REJECTED = 'rejected',
}

/** Nilai suara pada sebuah berita: setuju (up) atau tidak setuju/hoax (down) */
export enum VoteValue {
  UP = 'up',
  DOWN = 'down',
}

/** Tujuan sebuah kode OTP */
export enum OtpPurpose {
  REGISTER = 'register',
  RESET_PASSWORD = 'reset_password',
}

/** Nomor darurat nasional yang dipakai sebagai cadangan jika layanan terdekat belum punya nomor terverifikasi */
export const FALLBACK_NUMBER_BY_CATEGORY: Record<ServiceCategory, string> = {
  [ServiceCategory.POLICE]: '110',
  [ServiceCategory.FIRE]: '113',
  [ServiceCategory.HOSPITAL]: '118',
  [ServiceCategory.AMBULANCE]: '119',
  [ServiceCategory.DISASTER]: '112',
  [ServiceCategory.SAR]: '115',
};
