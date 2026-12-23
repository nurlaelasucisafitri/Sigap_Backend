import { BadRequestException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { mkdirSync, openSync, readSync, closeSync } from 'node:fs';
import { resolve } from 'node:path';
import { diskStorage } from 'multer';

/** Ukuran maksimal foto: 5 MB */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** Folder penyimpanan foto laporan (dapat diubah lewat UPLOAD_DIR). Dibuat otomatis jika belum ada. */
export function uploadDir(): string {
  const dir = resolve(process.env.UPLOAD_DIR || 'uploads');
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** Opsi multer: simpan ke disk dengan nama acak, batasi ukuran, dan filter tipe file */
export const photoUploadOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir()),
    filename: (_req, file, cb) => {
      const ext = /\.png$/i.test(file.originalname) || file.mimetype === 'image/png' ? '.png' : '.jpg';
      cb(null, `${Date.now()}-${randomBytes(6).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: MAX_PHOTO_BYTES },
  // Aplikasi Flutter mengirim foto sebagai application/octet-stream, sehingga tipe juga dicek
  // dari ekstensi nama file; isi file diperiksa lagi (magic bytes) oleh sniffImageExtension.
  fileFilter: (
    _req: unknown,
    file: { mimetype: string; originalname: string },
    cb: (error: Error | null, accept: boolean) => void,
  ) => {
    const okMime = ['image/jpeg', 'image/png'].includes(file.mimetype);
    const okExt =
      file.mimetype === 'application/octet-stream' && /\.(jpe?g|png)$/i.test(file.originalname);
    if (okMime || okExt) cb(null, true);
    else cb(new BadRequestException('Format foto harus JPEG atau PNG.'), false);
  },
};

/**
 * Memeriksa isi file (4 byte pertama / magic bytes) untuk memastikan benar-benar gambar JPEG/PNG,
 * bukan file lain yang hanya berganti nama. Mengembalikan ekstensi yang sesuai, atau null jika bukan gambar.
 */
export function sniffImageExtension(path: string): '.jpg' | '.png' | null {
  const fd = openSync(path, 'r');
  const bytes = Buffer.alloc(4);
  try {
    readSync(fd, bytes, 0, 4, 0);
  } finally {
    closeSync(fd);
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return '.jpg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return '.png';
  return null;
}
