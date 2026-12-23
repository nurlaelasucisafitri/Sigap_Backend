import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Report } from '../reports/entities/report.entity.js';
import { ReportsModule } from '../reports/reports.module.js';
import { CommunityController } from './community.controller.js';
import { CommunityService } from './community.service.js';
import { Comment } from './entities/comment.entity.js';
import { ReportFlag } from './entities/report-flag.entity.js';
import { ReportVote } from './entities/report-vote.entity.js';

/** Module komunitas */
@Module({
  imports: [TypeOrmModule.forFeature([Report, ReportVote, ReportFlag, Comment]), ReportsModule],
  controllers: [CommunityController],
  providers: [CommunityService],
})
export class CommunityModule {}
