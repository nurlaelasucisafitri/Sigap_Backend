import { ServiceUnavailableException } from '@nestjs/common';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import { join, parse } from 'node:path';

/**
 * Mengirim foto ke layanan blur (ai-service) lalu menimpa berkas dengan hasil blur wajah & plat.
 * Hasil selalu JPEG, jadi mengembalikan nama berkas baru (berekstensi .jpg).
 * Jika layanan gagal, error dilempar dan pemanggil harus membuang foto aslinya.
 */
export async function anonymizeImage(filePath: string): Promise<string> {
  const aiUrl = process.env.AI_URL ?? 'http://127.0.0.1:8000';
  const original = await readFile(filePath);

  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(original)]), 'foto.jpg');

  let result: Buffer;
  try {
    const res = await fetch(`${aiUrl}/anonymize`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`Layanan blur membalas ${res.status}`);
    result = Buffer.from(await res.arrayBuffer());
  } catch (err) {
    console.error('[anonymize]', (err as Error).message);
    throw new ServiceUnavailableException('Foto belum bisa diproses, coba lagi sebentar.');
  }

  const { dir, name } = parse(filePath);
  const newPath = join(dir, `${name}.jpg`);
  await writeFile(newPath, result);
  if (newPath !== filePath) await unlink(filePath).catch(() => undefined);
  return `${name}.jpg`;
}