import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * Middleware pencatatan (logging) untuk setiap permintaan HTTP yang masuk ke server.
 * Mencatat metode HTTP, URL, status code, ukuran response, User-Agent, alamat IP,
 * serta lama waktu pemrosesan (response time) dalam milidetik.
 */
@Injectable()
export class LogMiddlewareMiddleware implements NestMiddleware {
  // Membuat instance Logger bawaan NestJS dengan konteks label 'HTTP'
  private readonly logger = new Logger('HTTP');
  
  /**
   * Method utama NestMiddleware yang dipanggil sebelum request diteruskan ke route handler.
   */
  use(req: Request, res: Response, next: NextFunction) { 
    // Mengambil informasi dasar request yang masuk
    const { method, originalUrl, ip } = req;
    const userAgent = req.get('user-agent') || '';
    // Mencatat waktu mulai request untuk menghitung durasi pemrosesan
    const startTime = Date.now();
    
    // Event 'finish' dipicu saat seluruh response selesai dikirim ke client
    res.on('finish', () => {
      const { statusCode } = res;
      const contentLength = res.get('content-length');
      // Menghitung total waktu respons dalam milidetik (ms)
      const responseTime = Date.now() - startTime;

      // Menampilkan ringkasan log HTTP di console server
      this.logger.log(
        `${method} ${originalUrl} ${statusCode} ${contentLength || 0} 
        - ${userAgent} ${ip} - ${responseTime}ms`,
      );
    });
    
    // Melanjutkan eksekusi request ke middleware berikutnya atau route handler
    next();
  }
}
