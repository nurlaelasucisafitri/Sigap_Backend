import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import {
  cleanReviewText,
  mapHfLabel,
  parseHfScores,
  SentimentService,
} from './sentiment.service.js';

describe('SentimentService helpers', () => {
  it('cleans URLs, punctuation, and normalizes Indonesian slang', () => {
    expect(cleanReviewText('Apk ini lemot bgt pas GPS nyala! https://example.com')).toBe(
      'aplikasi ini lambat banget saat lokasi gps aktif',
    );
  });

  it('maps Hugging Face labels correctly', () => {
    expect(mapHfLabel('LABEL_0')).toBe('negatif');
    expect(mapHfLabel('negative')).toBe('negatif');
    expect(mapHfLabel('LABEL_1')).toBe('netral');
    expect(mapHfLabel('neutral')).toBe('netral');
    expect(mapHfLabel('LABEL_2')).toBe('positif');
    expect(mapHfLabel('positive')).toBe('positif');
  });

  it('parses nested Hugging Face array responses', () => {
    const parsed = parseHfScores([
      [
        { label: 'LABEL_0', score: 0.87123 },
        { label: 'LABEL_1', score: 0.1 },
        { label: 'LABEL_2', score: 0.02877 },
      ],
    ]);
    expect(parsed).toEqual({
      sentiment: 'negatif',
      confidence: 0.8712,
      scores: {
        negatif: 0.8712,
        netral: 0.1,
        positif: 0.0288,
      },
    });
  });

  it('falls back to neutral when HF_TOKEN is empty', async () => {
    const config = {
      get: (key: string) => {
        if (key === 'HF_MODEL_ID') return 'Alief123/Review_Ulasan';
        if (key === 'HF_TOKEN') return '';
        return undefined;
      },
    } as ConfigService;

    const service = new SentimentService(config);
    const result = await service.analyze('Tombol SOS macet pas darurat');
    expect(result).toEqual({
      sentiment: 'netral',
      confidence: 0,
      scores: { negatif: 0, netral: 1, positif: 0 },
      needs_attention: false,
      model_used: 'fallback_no_token',
    });
  });
});
