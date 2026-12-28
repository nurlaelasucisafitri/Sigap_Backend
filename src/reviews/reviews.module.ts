import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppReview } from './entities/app-review.entity.js';
import { ReviewsController } from './reviews.controller.js';
import { ReviewsService } from './reviews.service.js';
import { SentimentService } from './sentiment.service.js';

/** Module ulasan aplikasi & analisis sentimen Hugging Face */
@Module({
  imports: [TypeOrmModule.forFeature([AppReview])],
  controllers: [ReviewsController],
  providers: [ReviewsService, SentimentService],
  exports: [ReviewsService, SentimentService],
})
export class ReviewsModule {}
