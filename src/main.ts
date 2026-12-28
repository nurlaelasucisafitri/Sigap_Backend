import 'reflect-metadata';
import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common/pipes/validation.pipe.js';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './filters/http-exception/http-exception.filter.js';
import { TransformResponseInterceptor } from './interceptors/transform-response/transform-response.interceptor.js';
import { uploadDir } from './reports/upload.util.js';

/**
 * Titik masuk utama (entry point) aplikasi NestJS SIGAP API.
 * Membuat instance aplikasi, mendaftarkan konfigurasi global
 * (ValidationPipe, TransformResponseInterceptor, AllExceptionsFilter), menyajikan foto laporan
 * sebagai file statis di /uploads, lalu menjalankan server HTTP.
 */
async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Mengizinkan akses dari aplikasi web (mis. Flutter web, panel admin React) ke API ini
  app.enableCors();

  // Aplikasi Flutter memanggil /api/v1/..., dashboard memanggil tanpa awalan. Keduanya diterima.
  app.use((req: { url: string }, _res: unknown, next: () => void) => {
    req.url = req.url.replace(/^\/api\/v1(?=\/)/, '');
    next();
  });

  // Mendaftarkan ValidationPipe secara global agar setiap request DTO otomatis divalidasi
  app.useGlobalPipes(
    new ValidationPipe({
      // Menghapus properti yang tidak terdaftar di dalam DTO
      whitelist: true,
      // Mengembalikan error 400 jika client mengirim properti tidak dikenal
      forbidNonWhitelisted: true,
      // Mengubah payload mentah menjadi instance kelas DTO
      transform: true,
      transformOptions: {
        // Konversi tipe otomatis (mis. string "123" di query menjadi number 123)
        enableImplicitConversion: true,
      },
    }),
  );

  // Membungkus semua response sukses ke format standar { success, message, statusCode, data }
  app.useGlobalInterceptors(new TransformResponseInterceptor());
  // Menyeragamkan semua response error ke format { success:false, message, statusCode }
  app.useGlobalFilters(new AllExceptionsFilter());

  // Foto laporan dapat diakses di http://<server>/uploads/<nama-file>
  app.useStaticAssets(uploadDir(), { prefix: '/uploads' });

  // Menjalankan server HTTP pada port dari environment variable PORT (default: 3000)
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
// Memanggil fungsi bootstrap untuk memulai aplikasi
await bootstrap();
