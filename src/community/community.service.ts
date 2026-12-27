import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request } from 'express';
import { Not, Repository } from 'typeorm';
import { AppAbility, ensureCan } from '../casl/casl-ability.factory.js';
import { ApiResponse } from '../common/http/api-response.js';
import { timeAgo } from '../common/utils/time.util.js';
import { ReportStatus, VoteValue } from '../config/enum.js';
import { Report } from '../reports/entities/report.entity.js';
import { ReportsService } from '../reports/reports.service.js';
import { FeedQueryDto } from './dto/community.dto.js';
import { Comment } from './entities/comment.entity.js';
import { ReportFlag } from './entities/report-flag.entity.js';
import { ReportVote } from './entities/report-vote.entity.js';

/** Layanan komunitas: feed berita, voting benar/hoax, melaporkan postingan, dan komentar */
@Injectable()
export class CommunityService {
  constructor(
    @InjectRepository(Report) private readonly reports: Repository<Report>,
    @InjectRepository(ReportVote) private readonly votes: Repository<ReportVote>,
    @InjectRepository(ReportFlag) private readonly flags: Repository<ReportFlag>,
    @InjectRepository(Comment) private readonly comments: Repository<Comment>,
    private readonly reportsService: ReportsService,
  ) {}

  /** Berita yang masih tayang (tidak dihapus dan tidak ditolak moderator) */
  private async livePost(id: string): Promise<Report> {
    const report = await this.reports.findOne({
      where: { id, status: Not(ReportStatus.REJECTED) },
    });
    if (!report) throw new NotFoundException('Berita tidak ditemukan.');
    return report;
  }

  /** Feed berita. Berita "Diduga hoax" diturunkan ke bawah (tidak dihapus). */
  async feed(viewerId: string, query: FeedQueryDto, req: Request) {
    const rows = await this.reportsService.queryPosts(viewerId, { excludeRejected: true, limit: 200 });
    const origin =
      query.lat !== undefined && query.lng !== undefined
        ? { lat: query.lat, lng: query.lng }
        : undefined;
    const items = rows.map((row) => this.reportsService.postView(row, req, origin));
    // sort() bersifat stabil: urutan waktu terbaru tetap terjaga di dalam masing-masing kelompok
    items.sort((a, b) => Number(a.is_suspected_hoax) - Number(b.is_suspected_hoax));
    return items.slice(0, query.limit ?? 20);
  }

  private async countsFor(viewerId: string, postId: string) {
    const [row] = await this.reportsService.queryPosts(viewerId, { id: postId });
    return this.reportsService.votesView(row);
  }

  /** Satu pengguna satu suara per berita (kunci gabungan); memilih lagi menimpa, 'none' membatalkan */
  async vote(viewerId: string, postId: string, value: 'up' | 'down' | 'none') {
    await this.livePost(postId);
    if (value === 'none') {
      await this.votes.delete({ reportId: postId, userId: viewerId });
    } else {
      await this.votes.upsert(
        { reportId: postId, userId: viewerId, value: value === 'up' ? VoteValue.UP : VoteValue.DOWN },
        ['reportId', 'userId'],
      );
    }
    return new ApiResponse(await this.countsFor(viewerId, postId), { message: 'Suara tercatat.' });
  }

  /** Melaporkan postingan. Satu pengguna hanya bisa melaporkan satu postingan satu kali. */
  async flag(viewerId: string, postId: string, reason: string) {
    await this.livePost(postId);
    await this.flags
      .createQueryBuilder()
      .insert()
      .values({ reportId: postId, userId: viewerId, reason: reason.trim() })
      .orIgnore()
      .execute();
    return new ApiResponse(await this.countsFor(viewerId, postId), {
      message: 'Laporan terkirim. Postingan ditandai untuk verifikasi.',
    });
  }

  private commentView(c: Comment) {
    return {
      id: c.id,
      author_id: c.authorId,
      author_name: c.author?.fullName ?? '',
      time_ago: timeAgo(c.createdAt),
      created_at: c.createdAt,
      text: c.text,
    };
  }

  async listComments(postId: string, ability?: AppAbility) {
    if (ability?.can('moderate', 'report')) {
      const report = await this.reports.findOne({ where: { id: postId } });
      if (!report) throw new NotFoundException('Berita tidak ditemukan.');
    } else {
      await this.livePost(postId);
    }
    const rows = await this.comments.find({
      where: { reportId: postId },
      relations: { author: true },
      order: { createdAt: 'ASC' },
    });
    return rows.map((row) => this.commentView(row));
  }

  async addComment(authorId: string, postId: string, text: string) {
    await this.livePost(postId);
    const saved = await this.comments.save(
      this.comments.create({ reportId: postId, authorId, text: text.trim() }),
    );
    const full = await this.comments.findOneOrFail({
      where: { id: saved.id },
      relations: { author: true },
    });
    return this.commentView(full);
  }

  /** Menghapus komentar. ABAC: `comment.delete.own` hanya untuk komentar milik sendiri. */
  async removeComment(id: string, ability: AppAbility) {
    const comment = await this.comments.findOne({ where: { id } });
    if (!comment) throw new NotFoundException('Komentar tidak ditemukan.');
    ensureCan(
      ability,
      'delete',
      'comment',
      { authorId: comment.authorId },
      'Anda hanya boleh menghapus komentar milik sendiri',
    );
    await this.comments.softDelete({ id });
    return null;
  }
}
