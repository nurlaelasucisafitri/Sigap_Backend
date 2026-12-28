import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApiResponse } from '../common/http/api-response.js';
import { AdminReviewsQueryDto, CreateReviewDto } from './dto/review.dto.js';
import { AppReview } from './entities/app-review.entity.js';
import { SentimentService } from './sentiment.service.js';

/** Layanan pengelolaan ulasan aplikasi & analisis sentimen */
@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(AppReview) private readonly reviews: Repository<AppReview>,
    private readonly sentiment: SentimentService,
  ) {}

  private view(r: AppReview) {
    return {
      id: r.id,
      user_id: r.userId,
      user_name: r.user?.fullName ?? null,
      user_email: r.user?.email ?? null,
      feature: r.feature,
      rating: r.rating,
      content: r.content,
      sentiment: r.sentiment,
      confidence: Number(r.confidence),
      scores: r.scores ?? {},
      needs_attention: r.needsAttention,
      model_used: r.modelUsed,
      created_at: r.createdAt,
    };
  }

  async create(userId: string, dto: CreateReviewDto) {
    const content = dto.content.trim();
    const analysis = await this.sentiment.analyze(content);
    const saved = await this.reviews.save(
      this.reviews.create({
        userId,
        feature: dto.feature.trim(),
        rating: dto.rating,
        content,
        sentiment: analysis.sentiment,
        confidence: analysis.confidence,
        scores: analysis.scores,
        needsAttention: analysis.needs_attention,
        modelUsed: analysis.model_used,
      }),
    );
    const full = await this.reviews.findOneOrFail({
      where: { id: saved.id },
      relations: { user: true },
    });
    return new ApiResponse(this.view(full), { message: 'Terima kasih atas ulasan Anda.' });
  }

  async listMine(userId: string) {
    const rows = await this.reviews.find({
      where: { userId },
      relations: { user: true },
      order: { createdAt: 'DESC' },
    });
    return rows.map((r) => this.view(r));
  }

  async adminList(query: AdminReviewsQueryDto = {}) {
    const qb = this.reviews
      .createQueryBuilder('r')
      .leftJoinAndSelect('r.user', 'u')
      .orderBy('r.createdAt', 'DESC');

    if (query.sentiment) {
      qb.andWhere('r.sentiment = :sentiment', { sentiment: query.sentiment });
    }
    if (query.needs_attention !== undefined) {
      qb.andWhere('r.needs_attention = :needsAttention', { needsAttention: query.needs_attention });
    }

    const rows = await qb.getMany();
    return rows.map((r) => this.view(r));
  }

  async remove(id: string) {
    const result = await this.reviews.softDelete({ id });
    if (!result.affected) throw new NotFoundException('Ulasan tidak ditemukan');
    return new ApiResponse(null, { message: 'Ulasan berhasil dihapus.' });
  }
}
