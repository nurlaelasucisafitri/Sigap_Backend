import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import type { Request } from 'express';
import { rename, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { DataSource, Repository } from 'typeorm';
import { AppAbility, ensureCan } from '../casl/casl-ability.factory.js';
import { ApiResponse } from '../common/http/api-response.js';
import { haversineKm } from '../common/utils/geo.util.js';
import { formatKm, timeAgo } from '../common/utils/time.util.js';
import { ReportStatus } from '../config/enum.js';
import { CreateReportDto, UpdateReportDto } from './dto/report.dto.js';
import { Report } from './entities/report.entity.js';
import { sniffImageExtension } from './upload.util.js';
import { anonymizeImage } from './anonymize.util.js';

/** Satu baris hasil query laporan beserta statistik suara/komentar */
export interface PostRow {
  id: string;
  author_id: string;
  author_name: string;
  is_anonymous: boolean;
  category: string;
  description: string;
  latitude: number;
  longitude: number;
  address: string | null;
  photo: string;
  status: string;
  created_at: Date;
  upvotes: number;
  downvotes: number;
  flags: number;
  comments_count: number;
  my_vote: string | null;
  my_flag: number;
}

interface PostFilter {
  authorId?: string;
  status?: string;
  excludeRejected?: boolean;
  id?: string;
  limit?: number;
}

/**
 * Layanan laporan kejadian: membuat, mengubah (ABAC), menghapus (ABAC), moderasi,
 * serta query bersama "laporan + statistik suara" yang dipakai feed, riwayat, dan moderasi.
 */
@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Report) private readonly reports: Repository<Report>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  // ------------------------------------------------------------ pengaturan

  /** Ambang "Diduga hoax" (mengikuti aplikasi mobile: downvote >= 10 ATAU laporan >= 1); dapat diatur lewat .env */
  private get hoaxThreshold(): number {
    return this.config.get<number>('HOAX_THRESHOLD') ?? 10;
  }
  private get reportThreshold(): number {
    return this.config.get<number>('REPORT_THRESHOLD') ?? 1;
  }

  /** Alamat dasar server untuk membentuk URL foto (BASE_URL, atau dari request) */
  baseUrl(req: Request): string {
    return this.config.get<string>('BASE_URL') || `${req.protocol}://${req.get('host')}`;
  }

  // --------------------------------------------------------------- query

  /** Mengambil laporan beserta jumlah upvote/downvote/laporan/komentar dan suara milik pembaca */
  async queryPosts(viewerId: string, filter: PostFilter = {}): Promise<PostRow[]> {
    const params: unknown[] = [viewerId];
    const where: string[] = ['r.deleted_at IS NULL'];
    if (filter.authorId) {
      params.push(filter.authorId);
      where.push(`r.author_id = $${params.length}`);
    }
    if (filter.status) {
      params.push(filter.status);
      where.push(`r.status = $${params.length}`);
    }
    if (filter.id) {
      params.push(filter.id);
      where.push(`r.id = $${params.length}`);
    }
    if (filter.excludeRejected) where.push(`r.status <> 'rejected'`);
    const limit = filter.limit ? `LIMIT ${Math.floor(filter.limit)}` : '';

    return this.dataSource.query(
      `SELECT r.id, r.author_id, u.full_name AS author_name, r.is_anonymous, r.category, r.description,
              r.latitude, r.longitude, r.address, r.photo, r.status, r.created_at,
              (SELECT COUNT(*) FROM report_votes v WHERE v.report_id = r.id AND v.value = 'up')::int AS upvotes,
              (SELECT COUNT(*) FROM report_votes v WHERE v.report_id = r.id AND v.value = 'down')::int AS downvotes,
              (SELECT COUNT(*) FROM report_flags f WHERE f.report_id = r.id)::int AS flags,
              (SELECT COUNT(*) FROM comments c WHERE c.report_id = r.id AND c.deleted_at IS NULL)::int AS comments_count,
              (SELECT v.value FROM report_votes v WHERE v.report_id = r.id AND v.user_id = $1) AS my_vote,
              (SELECT COUNT(*) FROM report_flags f WHERE f.report_id = r.id AND f.user_id = $1)::int AS my_flag
         FROM reports r JOIN users u ON u.id = r.author_id
        WHERE ${where.join(' AND ')}
        ORDER BY r.created_at DESC ${limit}`,
      params,
    );
  }

  /** Ringkasan suara sebuah berita, termasuk status "Diduga hoax" */
  votesView(row: PostRow) {
    return {
      upvotes: row.upvotes,
      downvotes: row.downvotes,
      reports: row.flags,
      comments_count: row.comments_count,
      my_vote: row.my_vote ?? null,
      is_reported: row.my_flag > 0,
      is_suspected_hoax:
        row.downvotes >= this.hoaxThreshold || row.flags >= this.reportThreshold,
    };
  }

  /** Bentuk berita untuk feed komunitas */
  postView(row: PostRow, req: Request, origin?: { lat: number; lng: number }) {
    const km = origin
      ? haversineKm(origin.lat, origin.lng, Number(row.latitude), Number(row.longitude))
      : null;
    return {
      id: row.id,
      author_name: row.is_anonymous ? 'Anonim' : row.author_name,
      time_ago: timeAgo(new Date(row.created_at)),
      distance: formatKm(km),
      category: row.category,
      title: row.address ? `${row.category} di ${row.address}` : row.category,
      description: row.description,
      image_url: `${this.baseUrl(req)}/uploads/${row.photo}`,
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      status: row.status,
      created_at: row.created_at,
      ...this.votesView(row),
    };
  }

  /** Riwayat laporan milik sendiri */
  async listMine(userId: string, req: Request) {
    const rows = await this.queryPosts(userId, { authorId: userId });
    return rows.map((row) => ({
      id: row.id,
      category: row.category,
      description: row.description,
      address: row.address,
      image_url: `${this.baseUrl(req)}/uploads/${row.photo}`,
      status: row.status,
      created_at: row.created_at,
      ...this.votesView(row),
    }));
  }

  // --------------------------------------------------------------- tulis

  /** Membuat laporan baru. Isi file diperiksa ulang (harus JPEG/PNG asli) sebelum disimpan. */
  async create(authorId: string, dto: CreateReportDto, file: Express.Multer.File | undefined) {
    if (!file) throw new BadRequestException('Foto wajib dikirim (JPEG/PNG, maks. 5 MB).');

    const ext = sniffImageExtension(file.path);
    if (!ext) {
      await unlink(file.path).catch(() => undefined);
      throw new BadRequestException('File bukan foto JPEG/PNG yang valid.');
    }
    let filename = file.filename;
    if (!filename.endsWith(ext)) {
      const renamed = filename.replace(/\.[^.]+$/, ext);
      await rename(join(dirname(file.path), filename), join(dirname(file.path), renamed));
      filename = renamed;
    }
        // Blur wajah & plat nomor. Jika gagal, foto asli dibuang dan laporan ditolak.
    const uploadDir = dirname(file.path);
    try {
      filename = await anonymizeImage(join(uploadDir, filename));
    } catch (err) {
      await unlink(join(uploadDir, filename)).catch(() => undefined);
      throw err;
    }



    const saved = await this.reports.save(
      this.reports.create({
        authorId,
        category: dto.category,
        description: dto.description.trim(),
        latitude: dto.latitude,
        longitude: dto.longitude,
        address: dto.address?.trim() || null,
        accuracy: dto.accuracy ?? null,
        isAnonymous: dto.is_anonymous ?? false,
        photo: filename,
      }),
    );
    return new ApiResponse(
      {
        report_id: saved.id,
        status: saved.status,
        created_at: saved.createdAt,
      },
      { message: 'Laporan berhasil dikirim dan menunggu verifikasi.' },
    );
  }

  private async findOrFail(id: string): Promise<Report> {
    const report = await this.reports.findOne({ where: { id } });
    if (!report) throw new NotFoundException('Laporan tidak ditemukan');
    return report;
  }

  /** Mengubah laporan. ABAC: `report.edit.own` hanya untuk laporan milik sendiri. */
  async update(id: string, dto: UpdateReportDto, ability: AppAbility) {
    const report = await this.findOrFail(id);
    ensureCan(
      ability,
      'edit',
      'report',
      { authorId: report.authorId },
      'Anda hanya boleh mengubah laporan milik sendiri',
    );
    if (dto.category !== undefined) report.category = dto.category;
    if (dto.description !== undefined) report.description = dto.description.trim();
    if (dto.address !== undefined) report.address = dto.address.trim() || null;
    const saved = await this.reports.save(report);
    return {
      id: saved.id,
      category: saved.category,
      description: saved.description,
      address: saved.address,
      status: saved.status,
    };
  }

  /** Menghapus laporan (soft delete). ABAC: `report.delete.own` hanya untuk laporan milik sendiri. */
  async remove(id: string, ability: AppAbility) {
    const report = await this.findOrFail(id);
    ensureCan(
      ability,
      'delete',
      'report',
      { authorId: report.authorId },
      'Anda hanya boleh menghapus laporan milik sendiri',
    );
    await this.reports.softDelete({ id });
    return null;
  }

  // ------------------------------------------------------------ moderasi

  /** Daftar semua laporan untuk moderator (opsional difilter status) */
  async adminList(viewerId: string, req: Request, status?: ReportStatus) {
    const rows = await this.queryPosts(viewerId, { status });
    return rows.map((row) => ({
      id: row.id,
      author_name: row.author_name,
      is_anonymous: row.is_anonymous,
      category: row.category,
      description: row.description,
      address: row.address,
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      image_url: `${this.baseUrl(req)}/uploads/${row.photo}`,
      status: row.status,
      created_at: row.created_at,
      ...this.votesView(row),
    }));
  }

  async setStatus(id: string, status: ReportStatus) {
    const result = await this.reports.update({ id }, { status });
    if (!result.affected) throw new NotFoundException('Laporan tidak ditemukan');
    return new ApiResponse({ id, status }, { message: 'Status laporan diperbarui.' });
  }
}
