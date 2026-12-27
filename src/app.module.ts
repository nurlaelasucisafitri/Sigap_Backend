import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import Joi from 'joi';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { CaslModule } from './casl/casl.module.js';
import { CommonModule } from './common/common.module.js';
import { CommunityModule } from './community/community.module.js';
import { EmergencyServicesModule } from './emergency-services/emergency-services.module.js';
import { FirstAidModule } from './first-aid/first-aid.module.js';
import { LogMiddlewareMiddleware } from './middlewares/log-middleware/log-middleware.middleware.js';
import { PermissionsModule } from './permissions/permissions.module.js';
import { ProfileModule } from './profile/profile.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { ReviewsModule } from './reviews/reviews.module.js';
import { RolesModule } from './roles/roles.module.js';
import { StatsModule } from './stats/stats.module.js';
import { UsersModule } from './users/users.module.js';

/**
 * Modul akar (Root Module) aplikasi SIGAP API.
 * Menyatukan konfigurasi environment, koneksi PostgreSQL (TypeORM), seluruh modul fitur,
 * serta middleware logging.
 */
@Module({
  imports: [
    // Membaca file .env dan memvalidasi variabel environment saat startup (gagal cepat jika ada yang kurang)
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        PORT: Joi.number().default(3000),
        NODE_ENV: Joi.string().valid('development', 'staging', 'production', 'test').default('development'),
        DB_HOST: Joi.string().required(),
        DB_PORT: Joi.number().default(5432),
        DB_USERNAME: Joi.string().required(),
        DB_PASSWORD: Joi.string().required(),
        DB_DATABASE: Joi.string().required(),
        JWT_SECRET: Joi.string().required(),
        // Masa berlaku access token. Aplikasi mobile belum memakai refresh token, jadi bawaannya 7 hari
        JWT_EXPIRES_IN: Joi.string().default('7d'),
        REFRESH_TOKEN_EXPIRES_DAYS: Joi.number().default(30),
        // Mode uji OTP: kode ikut dikirim di response dan dicetak di log (belum ada gateway SMS/WA)
        OTP_DEV_MODE: Joi.boolean().default(false),
        // Aturan "Diduga hoax": downvote >= HOAX_THRESHOLD ATAU laporan >= REPORT_THRESHOLD
        HOAX_THRESHOLD: Joi.number().default(10),
        REPORT_THRESHOLD: Joi.number().default(1),
        // Tampilkan semua nomor layanan (termasuk yang belum terverifikasi). Hanya untuk uji coba.
        SHOW_UNVERIFIED_PHONES: Joi.boolean().default(false),
        UPLOAD_DIR: Joi.string().default('uploads'),
        BASE_URL: Joi.string().uri().optional(),
        GOOGLE_CLIENT_IDS: Joi.string().allow('').optional(),
        GOOGLE_TOKENINFO_URL: Joi.string().uri().optional(),
        // Analisis sentimen ulasan via Hugging Face Inference API (opsional; fallback netral jika kosong)
        HF_MODEL_ID: Joi.string().default('Alief123/Review_Ulasan'),
        HF_TOKEN: Joi.string().allow('').optional(),
      }),
    }),

    // Koneksi database PostgreSQL memakai ConfigService
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.get<string>('DB_HOST'),
        port: config.get<number>('DB_PORT'),
        username: config.get<string>('DB_USERNAME'),
        password: config.get<string>('DB_PASSWORD'),
        database: config.get<string>('DB_DATABASE'),
        // Memuat otomatis entity yang didaftarkan lewat TypeOrmModule.forFeature() di tiap modul
        autoLoadEntities: true,
        // Skema database hanya diubah lewat migrasi (bukan synchronize)
        synchronize: false,
      }),
    }),

    // Infrastruktur akses (RBAC)
    CommonModule,
    CaslModule,
    AuthModule,
    UsersModule,
    RolesModule,
    PermissionsModule,

    // Modul fitur SIGAP
    ProfileModule,
    EmergencyServicesModule,
    ReportsModule,
    CommunityModule,
    StatsModule,
    FirstAidModule,
    ReviewsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  /** Mendaftarkan middleware logging untuk semua route */
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LogMiddlewareMiddleware).forRoutes('*');
  }
}
