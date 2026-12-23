import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { ApiResponse } from '../../common/http/api-response.js';

/**
 * Struktur standar JSON response yang dikembalikan oleh seluruh endpoint API.
 * Tipe generik `<T>` merepresentasikan tipe data payload di dalam properti `data`.
 */
export interface StandardResponse<T> {
  success: boolean;
  message: string;
  statusCode: number;
  data: T;
  // Properti tambahan opsional (lihat ApiResponse.options.extra)
  [key: string]: unknown;
}

// Pesan sukses bawaan berdasarkan HTTP method request
const DEFAULT_MESSAGES: Record<string, string> = {
  GET: 'Data berhasil diambil',
  POST: 'Permintaan berhasil diproses',
  PUT: 'Data berhasil diperbarui',
  PATCH: 'Data berhasil diperbarui',
  DELETE: 'Data berhasil dihapus',
};

/**
 * Global Interceptor untuk menyeragamkan format response sukses dari semua controller.
 * Dengan interceptor ini, controller cukup mengembalikan data mentahnya saja,
 * lalu interceptor otomatis membungkusnya ke format `StandardResponse`.
 * Jika controller mengembalikan `ApiResponse`, pesan dan properti tambahannya ikut dipakai.
 */
@Injectable()
export class TransformResponseInterceptor<T> implements NestInterceptor<
  T,
  StandardResponse<unknown>
> {
  /**
   * Mencegat alur eksekusi route handler dan memodifikasi nilai kembaliannya
   * menggunakan operator RxJS `map`.
   */
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<StandardResponse<unknown>> {
    // Mengambil konteks HTTP untuk mengakses objek request & response Express
    const httpContext = context.switchToHttp();
    const response = httpContext.getResponse<{ statusCode: number }>();
    const request = httpContext.getRequest<{ method: string }>();
    const defaultMessage =
      DEFAULT_MESSAGES[request.method] ?? 'Permintaan berhasil diproses';

    // Menjalankan route handler (next.handle()) lalu membungkus hasilnya ke format standar
    return next.handle().pipe(
      map((result: unknown) => {
        // HTTP status code yang ditetapkan oleh NestJS/controller (misal 200, 201)
        const statusCode = response.statusCode;

        if (result instanceof ApiResponse) {
          return {
            // Properti tambahan lebih dulu agar tidak dapat menimpa properti standar
            ...(result.options.extra ?? {}),
            success: true,
            message: result.options.message ?? defaultMessage,
            statusCode,
            data: result.data ?? null,
          };
        }

        return {
          success: true,
          message: defaultMessage,
          statusCode,
          // Jika controller mengembalikan undefined, ubah menjadi null agar konsisten di JSON
          data: result ?? null,
        };
      }),
    );
  }
}
