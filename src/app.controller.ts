import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from './auth/jwt-auth.guard.js';
import { Public } from './common/decorators/public.decorator.js';
import { AppService } from './app.service.js';

/** Controller dasar: endpoint publik untuk memeriksa apakah server berjalan */
@Controller()
@UseGuards(JwtAuthGuard)
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get()
  getStatus() {
    return this.appService.getStatus();
  }

  @Public()
  @Get('health')
  health() {
    return this.appService.getStatus();
  }
}
