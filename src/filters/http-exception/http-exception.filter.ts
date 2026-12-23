import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';

/**
 * Struktur standar JSON response error. Dibuat serupa dengan response sukses
 * (`success`, `message`, `statusCode`) agar mudah dibaca oleh aplikasi mobile.
 * Properti opsional `code` dipakai untuk kasus khusus (misalnya `LINK_REQUIRES_PASSWORD`).
 */
export interface ErrorResponse {
  success: false;
  message: string;
  statusCode: number;
  code?: string;
}

/**
 * Filter global yang menangkap semua exception dan mengubahnya menjadi format error standar:
 * - HttpException (400, 401, 403, 404, 409, ...): pesan diambil dari exception.
 *   Pesan validasi (array dari class-validator) digabung menjadi satu kalimat.
 * - Error lain (bug/kerusakan tak terduga): dicatat ke log server dan dibalas 500 generik
 *   tanpa membocorkan detail teknis ke client.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host
      .switchToHttp()
      .getResponse<{ status: (code: number) => { json: (body: unknown) => void } }>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Terjadi kesalahan pada server';
    let code: string | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else if (typeof body === 'object' && body !== null) {
        const payload = body as { message?: string | string[]; code?: string };
        if (Array.isArray(payload.message)) {
          message = payload.message.join('; ');
        } else if (typeof payload.message === 'string') {
          message = payload.message;
        }
        code = payload.code;
      }
    } else {
      this.logger.error(
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const errorBody: ErrorResponse = {
      success: false,
      message,
      statusCode,
      ...(code ? { code } : {}),
    };
    response.status(statusCode).json(errorBody);
  }
}
