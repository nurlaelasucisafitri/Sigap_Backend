import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../auth/jwt.strategy.js';
import { CaslAbilityFactory } from '../casl/casl-ability.factory.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { RequirePermissions } from '../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { CommunityService } from './community.service.js';
import { CommentDto, FeedQueryDto, FlagDto, VoteDto } from './dto/community.dto.js';

/** Komunitas: feed berita, voting, laporkan postingan, dan komentar */
@Controller('community')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CommunityController {
  constructor(
    private readonly communityService: CommunityService,
    private readonly casl: CaslAbilityFactory,
  ) {}

  @Get('feed')
  @RequirePermissions('report.view')
  feed(@CurrentUser() user: AuthenticatedUser, @Query() query: FeedQueryDto, @Req() req: Request) {
    return this.communityService.feed(user.id, query, req);
  }

  @Post('posts/:id/vote')
  @RequirePermissions('post.vote')
  vote(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VoteDto,
  ) {
    return this.communityService.vote(user.id, id, dto.value);
  }

  @Post('posts/:id/report')
  @RequirePermissions('post.flag')
  flag(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FlagDto,
  ) {
    return this.communityService.flag(user.id, id, dto.reason);
  }

  @Get('posts/:id/comments')
  @RequirePermissions('report.view')
  async listComments(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.communityService.listComments(id, await this.casl.createForUser(user.id));
  }

  @Post('posts/:id/comments')
  @RequirePermissions('comment.create')
  addComment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommentDto,
  ) {
    return this.communityService.addComment(user.id, id, dto.text);
  }

  /** Menghapus komentar (ABAC: `comment.delete` semua komentar, `comment.delete.own` milik sendiri) */
  @Delete('comments/:id')
  @RequirePermissions('comment.delete')
  async removeComment(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.communityService.removeComment(id, await this.casl.createForUser(user.id));
  }
}
