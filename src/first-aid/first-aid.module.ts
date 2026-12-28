import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RagService } from './rag.service.js';
import { FirstAidGuide } from './entities/first-aid-guide.entity.js';
import { FirstAidController } from './first-aid.controller.js';
import { FirstAidService } from './first-aid.service.js';

/** Module asisten P3K */
@Module({
  imports: [TypeOrmModule.forFeature([FirstAidGuide])],
  controllers: [FirstAidController],
  providers: [FirstAidService, RagService],
})
export class FirstAidModule {}
