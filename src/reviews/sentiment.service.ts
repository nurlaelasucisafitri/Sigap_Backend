import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { SentimentLabel } from './entities/app-review.entity.js';

export interface SentimentResult {
  sentiment: SentimentLabel;
  confidence: number;
  scores: Record<SentimentLabel, number>;
  needs_attention: boolean;
  model_used: string;
}

interface HfScoreItem {
  label: string;
  score: number;
}

const SLANG_DICT: Record<string, string> = {
  gak: 'tidak',
  ga: 'tidak',
  nggak: 'tidak',
  enggak: 'tidak',
  tdk: 'tidak',
  bgt: 'banget',
  bgd: 'banget',
  beneran: 'benar',
  apk: 'aplikasi',
  app: 'aplikasi',
  apps: 'aplikasi',
  hp: 'ponsel',
  lemot: 'lambat',
  lelet: 'lambat',
  ngelag: 'lambat',
  lag: 'lambat',
  ngaco: 'salah',
  eror: 'error',
  pas: 'saat',
  udah: 'sudah',
  udh: 'sudah',
  blm: 'belum',
  blom: 'belum',
  yg: 'yang',
  dgn: 'dengan',
  utk: 'untuk',
  klo: 'kalau',
  klu: 'kalau',
  kalo: 'kalau',
  biar: 'agar',
  bikin: 'membuat',
  nyala: 'aktif',
  kebaca: 'terbaca',
  kepencet: 'tertekan',
  kesel: 'kesal',
  mantap: 'bagus',
  ok: 'oke',
  okey: 'oke',
  recs: 'rekomendasi',
  rs: 'rumah sakit',
  damkar: 'pemadam kebakaran',
  p3k: 'pertolongan pertama',
  otp: 'kode otp',
  gps: 'lokasi gps',
};

/** Normalisasi teks ulasan bahasa Indonesia (selaras dengan Dashboard_Admin_Capstone) */
export function cleanReviewText(text: string): string {
  const lower = text.toLowerCase();
  const noUrls = lower.replace(/https?:\/\/\S+|www\.\S+/g, ' ');
  const alphaNum = noUrls.replace(/[^a-z0-9\s]/g, ' ');
  return alphaNum
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => SLANG_DICT[tok] ?? tok)
    .join(' ')
    .trim();
}

/** Pemetaan label mentah model Hugging Face menjadi label aplikasi */
export function mapHfLabel(raw: string): SentimentLabel {
  const lower = raw.trim().toLowerCase();
  if (lower === 'label_0' || lower.includes('neg')) return 'negatif';
  if (lower === 'label_2' || lower.includes('pos')) return 'positif';
  return 'netral';
}

/** Parse respons array Hugging Face menjadi skor terstruktur */
export function parseHfScores(data: unknown): {
  sentiment: SentimentLabel;
  confidence: number;
  scores: Record<SentimentLabel, number>;
} | null {
  let items: HfScoreItem[] = [];
  if (Array.isArray(data)) {
    if (Array.isArray(data[0])) {
      items = data[0] as HfScoreItem[];
    } else {
      items = data as HfScoreItem[];
    }
  }
  if (items.length === 0) return null;

  const scores: Record<SentimentLabel, number> = {
    negatif: 0,
    netral: 0,
    positif: 0,
  };
  for (const item of items) {
    if (typeof item?.label !== 'string' || typeof item?.score !== 'number') continue;
    const label = mapHfLabel(item.label);
    scores[label] = Number(item.score.toFixed(4));
  }
  const sentiment = (Object.keys(scores) as SentimentLabel[]).reduce((a, b) =>
    scores[a] >= scores[b] ? a : b,
  );
  return { sentiment, confidence: scores[sentiment], scores };
}

/**
 * Layanan analisis sentimen ulasan menggunakan Hugging Face Inference API.
 * Jika `HF_TOKEN` kosong atau API eksternal gagal, otomatis fallback ke `netral`
 * agar penyimpanan ulasan pengguna tetap berjalan lancar.
 */
@Injectable()
export class SentimentService {
  private readonly logger = new Logger(SentimentService.name);

  constructor(private readonly config: ConfigService) {}

  private get modelId(): string {
    return (this.config.get<string>('HF_MODEL_ID') ?? 'Alief123/Review_Ulasan').trim();
  }

  private get token(): string {
    return (this.config.get<string>('HF_TOKEN') ?? '').trim();
  }

  private fallback(modelUsed: string, confidence = 0): SentimentResult {
    return {
      sentiment: 'netral',
      confidence,
      scores: { negatif: 0, netral: 1, positif: 0 },
      needs_attention: false,
      model_used: modelUsed,
    };
  }

  private async callEndpoint(url: string, text: string): Promise<Response> {
    return fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.token}`,
      },
      body: JSON.stringify({
        inputs: text,
        options: { wait_for_model: true },
      }),
      signal: AbortSignal.timeout(10000),
    });
  }

  async analyze(rawText: string): Promise<SentimentResult> {
    const cleaned = cleanReviewText(rawText);
    if (!cleaned) {
      return this.fallback(this.modelId, 1);
    }
    if (!this.token) {
      return this.fallback('fallback_no_token', 0);
    }

    const routerUrl = `https://router.huggingface.co/hf-inference/models/${this.modelId}`;
    const legacyUrl = `https://api-inference.huggingface.co/models/${this.modelId}`;

    try {
      let res = await this.callEndpoint(routerUrl, cleaned);
      if (res.status === 404 || res.status === 410) {
        res = await this.callEndpoint(legacyUrl, cleaned);
      }
      if (!res.ok) {
        this.logger.warn(`Hugging Face API gagal (HTTP ${res.status}), menggunakan fallback netral.`);
        return this.fallback('fallback_hf_error', 0);
      }
      const data: unknown = await res.json().catch(() => null);
      const parsed = parseHfScores(data);
      if (!parsed) {
        this.logger.warn('Format respons Hugging Face tidak dikenali, menggunakan fallback netral.');
        return this.fallback('fallback_hf_error', 0);
      }
      return {
        sentiment: parsed.sentiment,
        confidence: parsed.confidence,
        scores: parsed.scores,
        needs_attention: parsed.sentiment === 'negatif',
        model_used: this.modelId,
      };
    } catch (error) {
      this.logger.warn(
        `Tidak dapat menghubungi Hugging Face API: ${error instanceof Error ? error.message : String(error)}`,
      );
      return this.fallback('fallback_hf_error', 0);
    }
  }
}
