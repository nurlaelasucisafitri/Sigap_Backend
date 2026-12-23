import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomInt } from 'node:crypto';
import { Repository } from 'typeorm';
import { OtpCode } from './entities/otp-code.entity.js';

/**
 * Layanan kode OTP sekali pakai.
 * CATATAN: belum ada gateway SMS/WhatsApp/email sungguhan. Pada mode uji (`OTP_DEV_MODE=true`)
 * kode dicetak di log server dan dikirim di response (`dev_otp`) agar bisa dicoba tanpa gateway.
 * Pada produksi, ganti bagian "pengiriman" dengan layanan pengirim pesan sesungguhnya.
 */
@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  // Masa berlaku kode (detik) dan batas percobaan salah
  static readonly TTL_SECONDS = 60;
  static readonly MAX_ATTEMPTS = 5;

  constructor(
    @InjectRepository(OtpCode) private readonly otpRepository: Repository<OtpCode>,
    private readonly config: ConfigService,
  ) {}

  /** Apakah server berjalan dalam mode uji OTP */
  get devMode(): boolean {
    return this.config.get<boolean>('OTP_DEV_MODE') === true;
  }

  private hash(code: string, userId: string): string {
    return createHash('sha256').update(`${userId}:${code}`).digest('hex');
  }

  /** Membuat kode baru (menimpa kode lama untuk tujuan yang sama) dan "mengirimkannya" */
  async issue(userId: string, purpose: string, channel: string): Promise<string> {
    const code = String(randomInt(0, 1000000)).padStart(6, '0');
    const expiresAt = new Date(Date.now() + OtpService.TTL_SECONDS * 1000);
    await this.otpRepository.upsert(
      {
        userId,
        purpose,
        codeHash: this.hash(code, userId),
        expiresAt,
        attempts: 0,
      },
      ['userId', 'purpose'],
    );
    // Pengiriman nyata belum ada: tampilkan di log server (hanya berguna untuk pengembangan)
    if (this.devMode) {
      this.logger.log(`[OTP ${purpose}] user ${userId} via ${channel}: ${code}`);
    }
    return code;
  }

  /** Memeriksa kode. Melempar error jika salah/kedaluwarsa; menghapus kode jika benar. */
  async verify(userId: string, purpose: string, code: string): Promise<void> {
    const otp = await this.otpRepository.findOne({ where: { userId, purpose } });
    if (!otp) {
      throw new BadRequestException('Kode OTP tidak ada. Silakan kirim ulang.');
    }
    if (otp.attempts >= OtpService.MAX_ATTEMPTS) {
      throw new HttpException(
        'Terlalu banyak percobaan. Kirim ulang kode OTP.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (Date.now() > otp.expiresAt.getTime()) {
      throw new BadRequestException('Kode OTP kedaluwarsa. Silakan kirim ulang.');
    }
    if (otp.codeHash !== this.hash(code, userId)) {
      await this.otpRepository.increment({ id: otp.id }, 'attempts', 1);
      throw new BadRequestException('Kode OTP salah.');
    }
    await this.otpRepository.delete({ id: otp.id });
  }
}
