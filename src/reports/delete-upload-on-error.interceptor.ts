import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { unlink } from 'node:fs';
import { catchError, Observable, throwError } from 'rxjs';

/**
 * Interceptor pembersih: jika request upload gagal (validasi body salah, dsb.), file foto yang
 * sudah terlanjur tersimpan di disk dihapus agar folder uploads tidak menumpuk file yatim.
 */
@Injectable()
export class DeleteUploadOnErrorInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<{ file?: { path: string } }>();
    return next.handle().pipe(
      catchError((error: unknown) => {
        if (request.file?.path) unlink(request.file.path, () => undefined);
        return throwError(() => error);
      }),
    );
  }
}
