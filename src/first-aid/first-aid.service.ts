import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApiResponse } from '../common/http/api-response.js';
import { CreateGuideDto, UpdateGuideDto } from './dto/first-aid.dto.js';
import { RagService, type ChatTurn, type ImageInput } from './rag.service.js';
import { FirstAidGuide } from './entities/first-aid-guide.entity.js';

// Catatan yang selalu disertakan pada jawaban asisten P3K
export const FIRST_AID_NOTE =
  'Isi panduan ini sementara dan perlu ditinjau tenaga kesehatan. Hubungi 112/119 untuk keadaan darurat.';

const view = (g: FirstAidGuide) => ({
  id: g.id,
  topic: g.topic,
  keywords: g.keywords,
  steps: g.steps,
  is_default: g.isDefault,
  sort_order: g.sortOrder,
});

/**
 * Asisten P3K berbasis ATURAN KATA KUNCI (bukan AI): pesan pengguna dicocokkan dengan kata kunci
 * panduan yang tersimpan di database; jika tidak ada yang cocok dipakai panduan umum.
 */
@Injectable()
export class FirstAidService {
  constructor(
    @InjectRepository(FirstAidGuide) private readonly guides: Repository<FirstAidGuide>,
    private readonly rag: RagService,
  ) {}

  async chat(message: string, historyJson?: string, image?: ImageInput) {
    const answer = await this.rag.answer(message, this.parseHistory(historyJson), await this.guides.find(), image);
    if (answer) {
      const guidance = {
        ...answer,
        priority: answer.emergency ? 1 : 2,
        mode: 'rag',
        steps: answer.steps.map((s, i) => ({ step: i + 1, ...s })),
      };
      const note = answer.grounded
        ? `Sumber: ${answer.sources.join('; ')}. Bukan pengganti tenaga medis.`
        : 'Belum ada di panduan SIGAP. Hubungi 119/112 atau tenaga kesehatan.';
      return new ApiResponse(guidance, { extra: { guidance, note } });
    }
    if (image) {
      throw new ServiceUnavailableException('Analisis foto sedang tidak tersedia. Hubungi 119/112 bila darurat.');
    }
    return this.keywordChat(message);
  }

  private parseHistory(json?: string): ChatTurn[] {
    try {
      const list = JSON.parse(json || '[]') as ChatTurn[];
      return list
        .filter((t) => (t.role === 'user' || t.role === 'model') && typeof t.text === 'string')
        .slice(-6)
        .map((t) => ({ role: t.role, text: t.text.slice(0, 1000) }));
    } catch {
      return [];
    }
  }

  /** Cadangan tanpa AI (kata kunci) bila GEMINI_API_KEY kosong atau layanan AI gagal */
  private async keywordChat(message: string) {
    const text = message.toLowerCase().trim();
    const candidates = await this.guides.find({
      where: { isDefault: false },
      order: { sortOrder: 'ASC', topic: 'ASC' },
    });
    const matched = candidates.find((g) => g.keywords.some((k) => text.includes(k.toLowerCase())));
    const guide = matched ?? (await this.guides.findOne({ where: { isDefault: true } }));

    const guidance = {
      priority: matched ? 1 : 2,
      mode: 'offline',
      topic: guide?.topic ?? 'Panduan Tanggap Umum',
      steps: (guide?.steps ?? [
        { title: 'Hubungi Bantuan', description: 'Hubungi 112/119 dan sebutkan lokasi dengan jelas.' },
      ]).map((step, index) => ({ step: index + 1, title: step.title, description: step.description })),
    };
    return new ApiResponse(guidance, { extra: { guidance, note: FIRST_AID_NOTE } });
  }

  // ------------------------------------------------------------------ admin

  async list() {
    const all = await this.guides.find({ order: { sortOrder: 'ASC', topic: 'ASC' } });
    return all.map(view);
  }

  async create(dto: CreateGuideDto) {
    return view(
      await this.guides.save(
        this.guides.create({
          topic: dto.topic.trim(),
          keywords: dto.keywords.map((k) => k.toLowerCase().trim()).filter(Boolean),
          steps: dto.steps,
          isDefault: dto.is_default ?? false,
          sortOrder: dto.sort_order ?? 0,
        }),
      ),
    );
  }

  async update(id: string, dto: UpdateGuideDto) {
    const guide = await this.guides.findOne({ where: { id } });
    if (!guide) throw new NotFoundException('Panduan tidak ditemukan');
    if (dto.topic !== undefined) guide.topic = dto.topic.trim();
    if (dto.keywords !== undefined) {
      guide.keywords = dto.keywords.map((k) => k.toLowerCase().trim()).filter(Boolean);
    }
    if (dto.steps !== undefined) guide.steps = dto.steps;
    if (dto.is_default !== undefined) guide.isDefault = dto.is_default;
    if (dto.sort_order !== undefined) guide.sortOrder = dto.sort_order;
    return view(await this.guides.save(guide));
  }

  async remove(id: string) {
    const result = await this.guides.delete({ id });
    if (!result.affected) throw new NotFoundException('Panduan tidak ditemukan');
    return null;
  }
}
