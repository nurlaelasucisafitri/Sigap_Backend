import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportsModule } from '../reports/reports.module.js';
import { User } from '../users/entities/user.entity.js';
import { EmergencyContact } from './entities/emergency-contact.entity.js';
import { ProfileController } from './profile.controller.js';
import { ProfileService } from './profile.service.js';

/** Module profil sendiri dan kontak darurat */
@Module({
  imports: [TypeOrmModule.forFeature([User, EmergencyContact]), ReportsModule],
  controllers: [ProfileController],
  providers: [ProfileService],
})
export class ProfileModule {}
