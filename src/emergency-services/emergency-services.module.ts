import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmergencyServicesController } from './emergency-services.controller.js';
import { EmergencyServicesService } from './emergency-services.service.js';
import { EmergencyService } from './entities/emergency-service.entity.js';
import { NationalHotlinesController } from './national-hotlines.controller.js';
import { NationalHotline } from './entities/national-hotline.entity.js';

/** Module layanan darurat terdekat */
@Module({
  imports: [TypeOrmModule.forFeature([EmergencyService, NationalHotline])],
  controllers: [EmergencyServicesController, NationalHotlinesController],
  providers: [EmergencyServicesService],
  exports: [EmergencyServicesService],
})
export class EmergencyServicesModule {}
