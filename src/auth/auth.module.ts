import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmergencyContact } from '../profile/entities/emergency-contact.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import { UserRole } from '../roles/entities/user-role.entity.js';
import { User } from '../users/entities/user.entity.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { OtpCode } from './entities/otp-code.entity.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { GoogleAuthService } from './google-auth.service.js';
import { JwtStrategy } from './jwt.strategy.js';
import { OtpService } from './otp.service.js';

/** Module autentikasi: pendaftaran, OTP, login (password & Google), JWT, refresh token */
@Module({
  imports: [
    TypeOrmModule.forFeature([User, Role, UserRole, EmergencyContact, RefreshToken, OtpCode]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        // Masa berlaku access token, misal "15m" atau "7d". Aplikasi mobile saat ini belum memakai
        // refresh token, sehingga bawaan .env.example adalah 7 hari.
        signOptions: { expiresIn: (config.get<string>('JWT_EXPIRES_IN') ?? '7d') as never },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, OtpService, GoogleAuthService, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}
