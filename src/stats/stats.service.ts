import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AppAbility } from '../casl/casl-ability.factory.js';
import { ApiResponse } from '../common/http/api-response.js';
import { MonthlyStatsQueryDto } from './stats.dto.js';

/** Layanan statistik jumlah laporan per bulan dan per kategori */
@Injectable()
export class StatsService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /**
   * Statistik bulanan. `scope=me` (bawaan) menghitung laporan milik sendiri;
   * `scope=all` menghitung seluruh laporan dan memerlukan permission `stats.view_all`.
   * Bulan dihitung menurut waktu Indonesia (WIB).
   */
  async monthly(userId: string, query: MonthlyStatsQueryDto, ability: AppAbility) {
    const all = query.scope === 'all';
    if (all && !ability.can('view_all', 'stats')) {
      throw new ForbiddenException('Anda tidak memiliki izin melihat statistik seluruh laporan');
    }
    const year = query.year ?? new Date().getFullYear();

    const params: unknown[] = [year];
    let ownerFilter = '';
    if (!all) {
      params.push(userId);
      ownerFilter = `AND author_id = $${params.length}`;
    }
    const rows: { m: number; category: string; n: number }[] = await this.dataSource.query(
      `SELECT EXTRACT(MONTH FROM created_at AT TIME ZONE 'Asia/Jakarta')::int AS m,
              category, COUNT(*)::int AS n
         FROM reports
        WHERE deleted_at IS NULL AND status <> 'rejected'
          AND EXTRACT(YEAR FROM created_at AT TIME ZONE 'Asia/Jakarta') = $1 ${ownerFilter}
        GROUP BY m, category`,
      params,
    );

    const months = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      total: 0,
      by_category: {} as Record<string, number>,
    }));
    for (const row of rows) {
      months[row.m - 1].total += row.n;
      months[row.m - 1].by_category[row.category] = row.n;
    }
    return new ApiResponse(months, { extra: { year, scope: all ? 'all' : 'me' } });
  }

  /** Ringkasan seluruh kejadian (hanya angka agregat) untuk semua pengguna login */
  async summary() {
    const months: { month: string; total: number }[] = await this.dataSource.query(
      `SELECT to_char(m, 'YYYY-MM') AS month, COUNT(r.id)::int AS total
         FROM generate_series(date_trunc('month', now() AT TIME ZONE 'Asia/Jakarta') - interval '5 months',
                              date_trunc('month', now() AT TIME ZONE 'Asia/Jakarta'), interval '1 month') m
         LEFT JOIN reports r ON date_trunc('month', r.created_at AT TIME ZONE 'Asia/Jakarta') = m
              AND r.deleted_at IS NULL AND r.status <> 'rejected'
        GROUP BY m ORDER BY m`,
    );
    const locations: { address: string; total: number }[] = await this.dataSource.query(
      `SELECT address, COUNT(*)::int AS total FROM reports
        WHERE deleted_at IS NULL AND status <> 'rejected' AND COALESCE(address, '') <> ''
        GROUP BY address ORDER BY total DESC LIMIT 5`,
    );
    return { months, locations };
  }
}
