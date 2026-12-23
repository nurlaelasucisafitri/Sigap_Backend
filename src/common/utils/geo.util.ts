/**
 * Menghitung jarak dua titik koordinat (kilometer) dengan rumus Haversine.
 * Dipakai untuk mengurutkan layanan darurat dari yang paling dekat dengan lokasi pengguna.
 */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (x: number) => (x * Math.PI) / 180;
  const a =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Membulatkan jarak ke 1 angka di belakang koma */
export function roundKm(km: number): number {
  return Math.round(km * 10) / 10;
}
