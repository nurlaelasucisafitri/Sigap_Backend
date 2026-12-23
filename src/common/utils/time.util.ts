/** Mengubah waktu menjadi teks relatif bahasa Indonesia ("5 menit yang lalu") untuk tampilan feed */
export function timeAgo(date: Date): string {
  const seconds = Math.max(0, (Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'baru saja';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} menit yang lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam yang lalu`;
  return `${Math.floor(hours / 24)} hari yang lalu`;
}

/** Format jarak untuk tampilan: 1.234 -> "1,2 km" */
export function formatKm(km: number | null): string | null {
  return km == null ? null : `${km.toFixed(1).replace('.', ',')} km`;
}

/**
 * Mengubah durasi singkat seperti "15m", "7d", "12h", "3600" menjadi jumlah detik.
 * Dipakai untuk mengisi `expires_in` pada response login.
 */
export function parseDurationSeconds(value: string): number {
  const match = /^(\d+)\s*([smhd]?)$/.exec(value.trim());
  if (!match) return 0;
  const amount = parseInt(match[1], 10);
  const unit = match[2] || 's';
  const factor: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return amount * factor[unit];
}
