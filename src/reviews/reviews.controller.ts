import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../auth/jwt.strategy.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { RequirePermissions } from '../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { AdminReviewsQueryDto, CreateReviewDto } from './dto/review.dto.js';
import { ReviewsService } from './reviews.service.js';

/** Ulasan aplikasi: kirim/lihat milik sendiri (pengguna) dan moderasi/sentimen (moderator/admin) */
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post('reviews')
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateReviewDto) {
    return this.reviewsService.create(user.id, dto);
  }

  @Get('me/reviews')
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.reviewsService.listMine(user.id);
  }

  @Get('admin/reviews')
  @RequirePermissions('report.moderate')
  adminList(@Query() query: AdminReviewsQueryDto) {
    return this.reviewsService.adminList(query);
  }

  @Delete('admin/reviews/:id')
  @RequirePermissions('report.moderate')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.reviewsService.remove(id);
  }
}
