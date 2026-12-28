<<<<<<< HEAD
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
=======
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateReviewDto } from './dto/review.dto.js';
import { AppReview } from './entities/app-review.entity.js';

type Label = 'negatif' | 'netral' | 'positif';

@Injectable()
export class ReviewsService {
  constructor(@InjectRepository(AppReview) private readonly repo: Repository<AppReview>) {}

  /** Model Hugging Face; jika token kosong/gagal, sentimen diperkirakan dari rating */
  private async analyze(text: string, rating: number) {
    const token = process.env.HF_TOKEN;
    const model = process.env.HF_MODEL_ID || 'Alief123/Review_Ulasan';
    if (token) {
      try {
        const res = await fetch(`https://router.huggingface.co/hf-inference/models/${model}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ inputs: text }),
          signal: AbortSignal.timeout(15000),
        });
        if (res.ok) {
          const json = (await res.json()) as unknown;
          const items = (Array.isArray(json) && Array.isArray(json[0]) ? json[0] : json) as { label: string; score: number }[];
          const scores: Record<Label, number> = { negatif: 0, netral: 0, positif: 0 };
          for (const item of items) {
            const l = item.label.toLowerCase();
            const key: Label = l === 'label_0' || l.includes('neg') ? 'negatif' : l === 'label_2' || l.includes('pos') ? 'positif' : 'netral';
            scores[key] = item.score;
          }
          const sentiment = (Object.keys(scores) as Label[]).reduce((a, b) => (scores[a] >= scores[b] ? a : b));
          return { sentiment, confidence: scores[sentiment], scores, modelUsed: model };
        }
      } catch {
        // lanjut ke perkiraan dari rating
      }
    }
    const sentiment: Label = rating <= 2 ? 'negatif' : rating >= 4 ? 'positif' : 'netral';
    return { sentiment, confidence: 0, scores: {}, modelUsed: 'perkiraan-dari-rating' };
  }

  async create(userId: string, dto: CreateReviewDto) {
    const result = await this.analyze(dto.content, dto.rating);
    const saved = await this.repo.save(this.repo.create({ userId, ...dto, ...result }));
    return { id: saved.id, sentiment: saved.sentiment };
  }

  adminList() {
    return this.repo.query(
      `SELECT r.id, r.user_id, u.full_name AS user_name, u.email AS user_email, r.feature, r.rating,
              r.content, r.sentiment, r.confidence, r.scores, (r.sentiment = 'negatif') AS needs_attention,
              r.model_used, r.created_at
         FROM app_reviews r LEFT JOIN users u ON u.id = r.user_id
        ORDER BY r.created_at DESC`,
    );
>>>>>>> 093575f (p3k dll)
  }
}
