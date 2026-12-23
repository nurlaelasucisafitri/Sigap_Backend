import { HttpException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Data identitas Google yang sudah diverifikasi */
export interface GoogleIdentity {
  sub: string;
  email: string;
  name: string | null;
}

interface TokenInfo {
  aud?: string;
  azp?: string;
  sub?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
}

/**
 * Memverifikasi token Google. Token dikirim ke endpoint `tokeninfo` milik Google untuk diperiksa,
 * lalu dicocokkan dengan Client ID aplikasi kita (GOOGLE_CLIENT_IDS) agar token milik aplikasi
 * lain ditolak. Email wajib sudah terverifikasi oleh Google.
 */
@Injectable()
export class GoogleAuthService {
  constructor(private readonly config: ConfigService) {}

  private get clientIds(): string[] {
    return (this.config.get<string>('GOOGLE_CLIENT_IDS') ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
  }

  async verify(params: { idToken?: string; accessToken?: string }): Promise<GoogleIdentity> {
    const ids = this.clientIds;
    if (ids.length === 0) {
      throw new HttpException(
        'Login Google belum dikonfigurasi di server (GOOGLE_CLIENT_IDS).',
        503,
      );
    }
    const baseUrl =
      this.config.get<string>('GOOGLE_TOKENINFO_URL') ||
      'https://oauth2.googleapis.com/tokeninfo';
    const query = params.idToken
      ? `id_token=${encodeURIComponent(params.idToken)}`
      : `access_token=${encodeURIComponent(params.accessToken ?? '')}`;

    let response: Response;
    try {
      response = await fetch(`${baseUrl}?${query}`, {
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new HttpException('Server tidak dapat menghubungi Google. Coba lagi.', 502);
    }
    if (!response.ok) {
      throw new HttpException('Token Google tidak valid atau kedaluwarsa.', 401);
    }

    const info = (await response.json()) as TokenInfo;
    const audienceOk =
      (info.aud && ids.includes(info.aud)) || (info.azp && ids.includes(info.azp));
    if (!audienceOk) {
      throw new HttpException('Token Google bukan untuk aplikasi ini.', 401);
    }
    if (!info.sub || !info.email) {
      throw new HttpException('Token Google tidak memuat email.', 401);
    }
    if (String(info.email_verified) !== 'true') {
      throw new HttpException('Email Google belum terverifikasi.', 401);
    }
    return {
      sub: String(info.sub),
      email: info.email.toLowerCase(),
      name: info.name ?? null,
    };
  }
}
