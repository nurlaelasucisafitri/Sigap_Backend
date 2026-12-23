import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator.js';
import {
  CaslAbilityFactory,
  hasPermission,
} from '../../casl/casl-ability.factory.js';
import type { AuthenticatedUser } from '../../auth/jwt.strategy.js';

/**
 * Guard otorisasi berbasis permission (RBAC). Dipasang SETELAH JwtAuthGuard:
 *   @UseGuards(JwtAuthGuard, PermissionsGuard)
 * Alur: baca permission yang diwajibkan route (dari @RequirePermissions) -> ambil permission milik
 * user dari DATABASE -> izinkan hanya jika semuanya terpenuhi. Pengecekan kepemilikan data
 * (aturan `.own`) dilakukan terpisah di service memakai CASL.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly casl: CaslAbilityFactory,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[] | undefined>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Route tanpa @RequirePermissions hanya membutuhkan login
    if (!required || required.length === 0) return true;

    const request = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();
    if (!request.user) {
      throw new UnauthorizedException('Silakan login terlebih dahulu');
    }

    const owned = await this.casl.getPermissionNames(request.user.id);
    const allowed = required.every((permission) =>
      hasPermission(owned, permission),
    );
    if (!allowed) {
      throw new ForbiddenException(
        'Anda tidak memiliki izin untuk mengakses resource ini',
      );
    }
    return true;
  }
}
