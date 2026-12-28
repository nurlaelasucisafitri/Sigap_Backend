import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../auth/jwt.strategy.js';
import { CaslAbilityFactory } from '../casl/casl-ability.factory.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { RequirePermissions } from '../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { MonthlyStatsQueryDto } from './stats.dto.js';
import { StatsService } from './stats.service.js';

/** Statistik laporan per bulan */
@Controller('stats')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class StatsController {
  constructor(
    private readonly statsService: StatsService,
    private readonly casl: CaslAbilityFactory,
  ) {}

  @Get('summary')
  @RequirePermissions('stats.view')
  summary() {
    return this.statsService.summary();
  }

  @Get('monthly')
  @RequirePermissions('stats.view')
  async monthly(@CurrentUser() user: AuthenticatedUser, @Query() query: MonthlyStatsQueryDto) {
    return this.statsService.monthly(user.id, query, await this.casl.createForUser(user.id));
  }
}
