import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/jwt.strategy.js';

/**
 * Decorator parameter `@CurrentUser()` mengambil objek user yang sedang login
 * (hasil `JwtStrategy.validate`) dari request, agar controller tidak perlu memakai `@Request()` mentah.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const request = context
      .switchToHttp()
      .getRequest<{ user: AuthenticatedUser }>();
    return request.user;
  },
);
