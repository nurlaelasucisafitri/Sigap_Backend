import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApiResponse } from '../common/http/api-response.js';
import { haversineKm, roundKm } from '../common/utils/geo.util.js';
import { FALLBACK_NUMBER_BY_CATEGORY, ServiceCategory } from '../config/enum.js';
import {
  CreateHotlineDto,
  CreateServiceDto,
  NearbyQueryDto,
  NearestQueryDto,
  UpdateHotlineDto,
  UpdateServiceDto,
} from './dto/service.dto.js';
import { EmergencyService } from './entities/emergency-service.entity.js';
import { NationalHotline } from './entities/national-hotline.entity.js';

/**
 * Layanan data layanan darurat terdekat.
 * Aturan keselamatan dari data seed: nomor yang belum terverifikasi TIDAK ditampilkan ke pengguna
 * (diganti nomor darurat nasional) kecuali SHOW_UNVERIFIED_PHONES=true (hanya untuk uji coba).
 */
@Injectable()
export class EmergencyServicesService {
  constructor(
    @InjectRepository(EmergencyService) private readonly services: Repository<EmergencyService>,
    @InjectRepository(NationalHotline) private readonly hotlines: Repository<NationalHotline>,
    private readonly config: ConfigService,
  ) {}

  private get showUnverified(): boolean {
    return this.config.get<boolean>('SHOW_UNVERIFIED_PHONES') === true;
  }

  /** Bentuk data layanan untuk pengguna aplikasi */
  private view(s: EmergencyService, distanceKm?: number) {
    const category = s.category as ServiceCategory;
    return {
      id: s.id,
      name: s.name,
      category: s.category,
      phone_number: s.phone && (s.phoneVerified || this.showUnverified) ? s.phone : '',
      phone_verified: s.phoneVerified,
      fallback_number: FALLBACK_NUMBER_BY_CATEGORY[category] ?? '112',
      address: s.address,
      city: s.city,
      district: s.district,
      is_24h: s.is24h,
      latitude: s.latitude,
      longitude: s.longitude,
      coord_quality: s.coordQuality,
      status_verifikasi: s.statusVerifikasi,
      ...(distanceKm !== undefined && { distance_km: distanceKm }),
    };
  }

  /** Bentuk data lengkap untuk admin/moderator (nomor tidak disembunyikan) */
  private adminView(s: EmergencyService) {
    return {
      id: s.id,
      ext_id: s.extId,
      name: s.name,
      category: s.category,
      phone_number: s.phone,
      phone_verified: s.phoneVerified,
      address: s.address,
      city: s.city,
      district: s.district,
      latitude: s.latitude,
      longitude: s.longitude,
      coord_quality: s.coordQuality,
      is_24h: s.is24h,
      source: s.source,
      verified_at: s.verifiedAt,
      status_verifikasi: s.statusVerifikasi,
      note: s.note,
      is_active: s.isActive,
    };
  }

  private async nationalNumbers() {
    const rows = await this.hotlines.find({ order: { sortOrder: 'ASC' } });
    return rows.map((h) => ({
      name: h.name,
      phone_number: h.number,
      category: h.category,
      description: h.description,
    }));
  }

  private activeWithCoordinates() {
    return this.services
      .createQueryBuilder('s')
      .where('s.is_active = true')
      .andWhere('s.latitude IS NOT NULL')
      .andWhere('s.longitude IS NOT NULL')
      .getMany();
  }

  /** Layanan dalam radius tertentu, diurutkan dari yang terdekat */
  async nearby(query: NearbyQueryDto) {
    const national = await this.nationalNumbers();
    if (query.lat === undefined || query.lng === undefined) {
      return new ApiResponse([], {
        message: 'GPS tidak aktif. Menampilkan nomor darurat nasional.',
        extra: { national_numbers: national },
      });
    }
    const radius = query.radius_km ?? 5;
    let rows = await this.activeWithCoordinates();
    if (query.category) rows = rows.filter((r) => r.category === query.category);

    const data = rows
      .map((r) => ({ r, km: haversineKm(query.lat!, query.lng!, r.latitude!, r.longitude!) }))
      .filter((x) => x.km <= radius)
      .sort((a, b) => a.km - b.km)
      .slice(0, 50)
      .map((x) => this.view(x.r, roundKm(x.km)));

    if (data.length === 0) {
      return new ApiResponse([], {
        message: 'Data layanan terdekat belum tersedia di wilayah ini.',
        extra: { national_numbers: national },
      });
    }
    return new ApiResponse(data);
  }

  /** Satu layanan terdekat untuk setiap kategori (dipakai tombol telepon cepat di beranda) */
  async nearest(query: NearestQueryDto) {
    const national = await this.nationalNumbers();
    const data: Record<string, ReturnType<EmergencyServicesService['view']> | null> =
      Object.fromEntries(Object.values(ServiceCategory).map((c) => [c, null]));

    if (query.lat === undefined || query.lng === undefined) {
      return new ApiResponse(data, {
        message: 'GPS tidak aktif. Menampilkan nomor darurat nasional.',
        extra: { national_numbers: national },
      });
    }
    const radius = query.radius_km ?? 50;
    const best: Record<string, number> = {};
    for (const r of await this.activeWithCoordinates()) {
      const km = haversineKm(query.lat, query.lng, r.latitude!, r.longitude!);
      if (km > radius) continue;
      if (best[r.category] === undefined || km < best[r.category]) {
        best[r.category] = km;
        data[r.category] = this.view(r, roundKm(km));
      }
    }
    return new ApiResponse(data, { extra: { national_numbers: national } });
  }

  // ------------------------------------------------------------------ admin

  async adminList() {
    const rows = await this.services.find({ order: { category: 'ASC', name: 'ASC' } });
    return rows.map((s) => this.adminView(s));
  }

  async create(dto: CreateServiceDto) {
    const entity = this.services.create({
      name: dto.name.trim(),
      category: dto.category,
      phone: dto.phone_number.trim(),
      source: dto.source.trim(),
      address: dto.address ?? null,
      city: dto.city ?? null,
      district: dto.district ?? null,
      latitude: dto.latitude ?? null,
      longitude: dto.longitude ?? null,
      coordQuality: dto.coord_quality ?? null,
      is24h: dto.is_24h ?? false,
      phoneVerified: dto.phone_verified ?? false,
      verifiedAt: dto.verified_at ?? null,
      statusVerifikasi: dto.status_verifikasi ?? 'belum_verifikasi',
      note: dto.note ?? null,
      isActive: dto.is_active ?? true,
    });
    return this.adminView(await this.services.save(entity));
  }

  async update(id: string, dto: UpdateServiceDto) {
    const s = await this.services.findOne({ where: { id } });
    if (!s) throw new NotFoundException('Layanan tidak ditemukan');
    if (Object.keys(dto).length === 0) throw new BadRequestException('Tidak ada data yang diubah');

    if (dto.name !== undefined) s.name = dto.name.trim();
    if (dto.category !== undefined) s.category = dto.category;
    if (dto.phone_number !== undefined) s.phone = dto.phone_number.trim();
    if (dto.source !== undefined) s.source = dto.source.trim();
    if (dto.address !== undefined) s.address = dto.address;
    if (dto.city !== undefined) s.city = dto.city;
    if (dto.district !== undefined) s.district = dto.district;
    if (dto.latitude !== undefined) s.latitude = dto.latitude;
    if (dto.longitude !== undefined) s.longitude = dto.longitude;
    if (dto.coord_quality !== undefined) s.coordQuality = dto.coord_quality;
    if (dto.is_24h !== undefined) s.is24h = dto.is_24h;
    if (dto.phone_verified !== undefined) s.phoneVerified = dto.phone_verified;
    if (dto.verified_at !== undefined) s.verifiedAt = dto.verified_at;
    if (dto.status_verifikasi !== undefined) s.statusVerifikasi = dto.status_verifikasi;
    if (dto.note !== undefined) s.note = dto.note;
    if (dto.is_active !== undefined) s.isActive = dto.is_active;
    return this.adminView(await this.services.save(s));
  }

  /** Menonaktifkan layanan (default) atau soft delete jika `softDelete = true` */
  async deactivate(id: string, softDelete = false) {
    if (softDelete) {
      const existing = await this.services.findOne({ where: { id } });
      if (!existing) throw new NotFoundException('Layanan tidak ditemukan');
      await this.services.update({ id }, { isActive: false });
      await this.services.softDelete({ id });
      return new ApiResponse(null, { message: 'Layanan berhasil dihapus.' });
    }
    const result = await this.services.update({ id }, { isActive: false });
    if (!result.affected) throw new NotFoundException('Layanan tidak ditemukan');
    return new ApiResponse(null, { message: 'Layanan dinonaktifkan.' });
  }

  // ------------------------------------------------------ admin hotlines

  private hotlineView(h: NationalHotline) {
    return {
      id: h.id,
      number: h.number,
      name: h.name,
      category: h.category,
      description: h.description,
      sort_order: h.sortOrder,
    };
  }

  async listHotlines() {
    const rows = await this.hotlines.find({ order: { sortOrder: 'ASC', number: 'ASC' } });
    return rows.map((h) => this.hotlineView(h));
  }

  async createHotline(dto: CreateHotlineDto) {
    const number = dto.number.trim();
    const existing = await this.hotlines.findOne({ where: { number } });
    if (existing) {
      throw new ConflictException(`Nomor darurat nasional "${number}" sudah terdaftar.`);
    }
    const entity = this.hotlines.create({
      number,
      name: dto.name.trim(),
      category: dto.category ?? 'all',
      description: dto.description?.trim() || null,
      sortOrder: dto.sort_order ?? 0,
    });
    return this.hotlineView(await this.hotlines.save(entity));
  }

  async updateHotline(id: string, dto: UpdateHotlineDto) {
    const h = await this.hotlines.findOne({ where: { id } });
    if (!h) throw new NotFoundException('Nomor darurat nasional tidak ditemukan');
    if (Object.keys(dto).length === 0) throw new BadRequestException('Tidak ada data yang diubah');

    if (dto.number !== undefined) {
      const number = dto.number.trim();
      const owner = await this.hotlines.findOne({ where: { number } });
      if (owner && owner.id !== id) {
        throw new ConflictException(`Nomor darurat nasional "${number}" sudah terdaftar.`);
      }
      h.number = number;
    }
    if (dto.name !== undefined) h.name = dto.name.trim();
    if (dto.category !== undefined) h.category = dto.category;
    if (dto.description !== undefined) {
      h.description = dto.description === null ? null : dto.description.trim() || null;
    }
    if (dto.sort_order !== undefined) h.sortOrder = dto.sort_order;
    return this.hotlineView(await this.hotlines.save(h));
  }

  async deleteHotline(id: string) {
    const result = await this.hotlines.delete({ id });
    if (!result.affected) throw new NotFoundException('Nomor darurat nasional tidak ditemukan');
    return new ApiResponse(null, { message: 'Nomor darurat nasional berhasil dihapus.' });
  }
}
