/**
 * Menormalkan nomor HP Indonesia ke format internasional (+62...).
 * Menerima "0812...", "62812...", atau "+62812..." (spasi, tanda hubung, dan kurung diabaikan).
 * Mengembalikan null jika bentuknya tidak valid.
 */
export function normalizePhone(input: unknown): string | null {
  let value = String(input ?? '').replace(/[\s\-()]/g, '');
  if (value.startsWith('62')) value = '+' + value;
  else if (value.startsWith('0')) value = '+62' + value.slice(1);
  return /^\+62\d{8,13}$/.test(value) ? value : null;
}
