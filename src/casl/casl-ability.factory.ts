import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  createMongoAbility,
  AbilityBuilder,
  MongoAbility,
  subject,
} from '@casl/ability';
import { ForbiddenException } from '@nestjs/common';
import { DataSource } from 'typeorm';

/** Tipe ability aplikasi: pasangan (action, subject) bertipe string */
export type AppAbility = MongoAbility;

/** Hasil penguraian nama permission, misal 'report.edit.own' -> { subject:'report', action:'edit', own:true } */
export interface ParsedPermission {
  subject: string;
  action: string;
  own: boolean;
}

/**
 * Mengurai nama permission berformat `<module>.<action>` atau `<module>.<action>.own`.
 * Contoh: 'report.edit.own' -> subject 'report', action 'edit', own true.
 */
export function parsePermissionName(name: string): ParsedPermission {
  const parts = name.split('.');
  const own = parts[parts.length - 1] === 'own' && parts.length >= 3;
  const base = own ? parts.slice(0, -1) : parts;
  return { subject: base[0], action: base.slice(1).join('.'), own };
}

/**
 * Mengecek apakah himpunan permission milik user memenuhi permission yang diwajibkan sebuah route.
 * Permission `.own` dianggap memenuhi di level route (pengecekan kepemilikan data dilakukan
 * kemudian di service lewat CASL), dan `<module>.manage` memenuhi semua action pada module itu.
 */
export function hasPermission(owned: string[], required: string): boolean {
  const need = parsePermissionName(required);
  return owned.some((name) => {
    const have = parsePermissionName(name);
    return (
      have.subject === need.subject &&
      (have.action === need.action || have.action === 'manage')
    );
  });
}

/**
 * Pabrik CASL Ability: mengubah daftar permission milik user (dari DATABASE) menjadi aturan CASL.
 * - 'x.action'     -> can(action, x)                              (boleh pada semua data)
 * - 'x.action.own' -> can(action, x, { authorId: <id user> })     (hanya data milik sendiri / ABAC)
 * - 'x.manage'     -> can('manage', x)                            (semua action pada module x)
 */
@Injectable()
export class CaslAbilityFactory {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /** Mengambil nama seluruh permission aktif milik user lewat role aktif yang dimilikinya */
  async getPermissionNames(userId: string): Promise<string[]> {
    const rows: { name: string }[] = await this.dataSource.query(
      `SELECT DISTINCT p.name
         FROM user_roles ur
         JOIN roles r ON r.id = ur.role_id AND r.is_active = true
         JOIN role_permissions rp ON rp.role_id = r.id
         JOIN permissions p ON p.id = rp.permission_id AND p.is_active = true
        WHERE ur.user_id = $1`,
      [userId],
    );
    return rows.map((row) => row.name);
  }

  /** Membangun Ability dari daftar nama permission (fungsi murni, mudah diuji) */
  buildAbility(permissionNames: string[], userId: string): AppAbility {
    const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);
    for (const name of permissionNames) {
      const parsed = parsePermissionName(name);
      if (parsed.own) {
        can(parsed.action, parsed.subject, { authorId: userId });
      } else {
        can(parsed.action, parsed.subject);
      }
    }
    return build();
  }

  /** Membangun Ability lengkap untuk satu user (query permission lalu bangun aturan) */
  async createForUser(userId: string): Promise<AppAbility> {
    return this.buildAbility(await this.getPermissionNames(userId), userId);
  }
}

/**
 * Memastikan ability mengizinkan `action` pada sebuah data (ABAC).
 * Melempar 403 jika tidak diizinkan. `resource` harus memuat `authorId` agar aturan `.own` dapat dicek.
 */
export function ensureCan(
  ability: AppAbility,
  action: string,
  subjectName: string,
  resource: Record<string, unknown>,
  message: string,
): void {
  if (!ability.can(action, subject(subjectName, { ...resource }))) {
    throw new ForbiddenException(message);
  }
}
