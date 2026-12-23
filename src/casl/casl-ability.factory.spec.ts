import { describe, expect, it } from 'vitest';
import {
  CaslAbilityFactory,
  hasPermission,
  parsePermissionName,
} from './casl-ability.factory.js';
import { subject } from '@casl/ability';
import { ROLE_PERMISSIONS, ROLE_USER, ROLE_MODERATOR } from '../common/constants/rbac.constants.js';
import { normalizePhone } from '../common/utils/phone.util.js';
import { haversineKm } from '../common/utils/geo.util.js';

describe('parsePermissionName', () => {
  it('mengurai permission biasa dan permission milik sendiri (.own)', () => {
    expect(parsePermissionName('report.create')).toEqual({ subject: 'report', action: 'create', own: false });
    expect(parsePermissionName('report.edit.own')).toEqual({ subject: 'report', action: 'edit', own: true });
    expect(parsePermissionName('stats.view_all')).toEqual({ subject: 'stats', action: 'view_all', own: false });
  });
});

describe('hasPermission (pengecekan di level route)', () => {
  it('permission .own memenuhi syarat route (kepemilikan dicek di service)', () => {
    expect(hasPermission(['report.edit.own'], 'report.edit')).toBe(true);
  });
  it('menolak jika action berbeda', () => {
    expect(hasPermission(['report.view'], 'report.create')).toBe(false);
  });
  it('<module>.manage memenuhi semua action module itu', () => {
    expect(hasPermission(['user.manage'], 'user.manage')).toBe(true);
    expect(hasPermission(['report.manage'], 'report.delete')).toBe(true);
  });
});

describe('CaslAbilityFactory.buildAbility (ABAC)', () => {
  const factory = new CaslAbilityFactory(undefined as never);

  it('warga hanya boleh mengubah/menghapus laporan MILIK SENDIRI', () => {
    const ability = factory.buildAbility(ROLE_PERMISSIONS[ROLE_USER], 'user-1');
    expect(ability.can('edit', subject('report', { authorId: 'user-1' }))).toBe(true);
    expect(ability.can('edit', subject('report', { authorId: 'user-2' }))).toBe(false);
    expect(ability.can('delete', subject('comment', { authorId: 'user-1' }))).toBe(true);
    expect(ability.can('delete', subject('comment', { authorId: 'user-2' }))).toBe(false);
    expect(ability.can('view_all', 'stats')).toBe(false);
  });

  it('moderator boleh mengubah laporan siapa saja dan melihat statistik seluruhnya', () => {
    const ability = factory.buildAbility(ROLE_PERMISSIONS[ROLE_MODERATOR], 'mod-1');
    expect(ability.can('edit', subject('report', { authorId: 'user-2' }))).toBe(true);
    expect(ability.can('view_all', 'stats')).toBe(true);
    expect(ability.can('delete', 'service')).toBe(false);
  });
});

describe('utilitas', () => {
  it('normalizePhone', () => {
    expect(normalizePhone('0812-3456-7890')).toBe('+6281234567890');
    expect(normalizePhone('6281234567890')).toBe('+6281234567890');
    expect(normalizePhone('abc')).toBeNull();
  });
  it('haversineKm: Kota Tegal ke RSUD Kardinah sekitar 2 km', () => {
    const km = haversineKm(-6.8694, 109.1402, -6.885067879497847, 109.13474874047778);
    expect(km).toBeGreaterThan(1.5);
    expect(km).toBeLessThan(2.5);
  });
});
