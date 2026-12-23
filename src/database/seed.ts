import * as argon2 from 'argon2';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EntityManager } from 'typeorm';
import dataSource from '../config/data-source.js';
import {
  ALL_PERMISSION_NAMES,
  PERMISSION_DEFINITIONS,
  ROLE_ADMIN,
  ROLE_DEFINITIONS,
  ROLE_MODERATOR,
  ROLE_PERMISSIONS,
  ROLE_USER,
} from '../common/constants/rbac.constants.js';
import { EmergencyService } from '../emergency-services/entities/emergency-service.entity.js';
import { NationalHotline } from '../emergency-services/entities/national-hotline.entity.js';
import { FirstAidGuide } from '../first-aid/entities/first-aid-guide.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';
import { RolePermission } from '../permissions/entities/role-permission.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import { UserRole } from '../roles/entities/user-role.entity.js';
import { User } from '../users/entities/user.entity.js';

/** Membaca file JSON di folder data/ (relatif terhadap folder proyek tempat perintah dijalankan) */
function readSeedFile<T>(name: string): T {
  return JSON.parse(readFileSync(join(process.cwd(), 'data', name), 'utf8')) as T;
}

interface ServiceSeed {
  id: string;
  name: string;
  category: string;
  district?: string;
  regency?: string;
  address?: string;
  phone_number?: string;
  phone_verified?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  coord_quality?: string;
  is_24h?: boolean;
  source?: string;
  source_ref?: string;
}

interface ServicesSeedFile {
  _meta?: { prepared?: string };
  national_hotlines: { number: string; name: string; category: string; description?: string }[];
  services: ServiceSeed[];
}

interface FirstAidSeedFile {
  guides: { keys: string[]; topic: string; steps: { title: string; description: string }[] }[];
  default: { topic: string; steps: { title: string; description: string }[] };
}

/** 1) Permission dan role beserta pemetaannya (RBAC). Aman dijalankan berulang kali. */
async function seedRbac(manager: EntityManager) {
  const permissionRepo = manager.getRepository(Permission);
  const roleRepo = manager.getRepository(Role);
  const rolePermissionRepo = manager.getRepository(RolePermission);

  for (const def of PERMISSION_DEFINITIONS) {
    const existing = await permissionRepo.findOne({ where: { name: def.name } });
    if (existing) {
      existing.description = def.description;
      await permissionRepo.save(existing);
    } else {
      await permissionRepo.save(permissionRepo.create(def));
    }
  }
  for (const def of ROLE_DEFINITIONS) {
    const existing = await roleRepo.findOne({ where: { name: def.name } });
    if (existing) {
      existing.description = def.description;
      await roleRepo.save(existing);
    } else {
      await roleRepo.save(roleRepo.create(def));
    }
  }

  const permissions = new Map((await permissionRepo.find()).map((p) => [p.name, p]));
  for (const [roleName, permissionNames] of Object.entries(ROLE_PERMISSIONS)) {
    const role = await roleRepo.findOneByOrFail({ name: roleName });
    for (const name of permissionNames) {
      const permission = permissions.get(name);
      if (!permission) continue;
      // Hanya menambah pasangan yang belum ada; perubahan manual oleh admin tidak ditimpa
      const exists = await rolePermissionRepo.exists({
        where: { roleId: role.id, permissionId: permission.id },
      });
      if (!exists) {
        await rolePermissionRepo.save(
          rolePermissionRepo.create({ roleId: role.id, permissionId: permission.id }),
        );
      }
    }
  }
  console.log(`RBAC: ${ALL_PERMISSION_NAMES.length} permission, ${ROLE_DEFINITIONS.length} role`);
}

/** 2) Akun awal: admin (dari .env), moderator, dan warga contoh untuk uji coba */
async function seedUsers(manager: EntityManager) {
  const userRepo = manager.getRepository(User);
  const roleRepo = manager.getRepository(Role);
  const userRoleRepo = manager.getRepository(UserRole);

  const accounts = [
    {
      fullName: 'Admin SIGAP',
      email: process.env.SEED_ADMIN_EMAIL || 'admin@sigap.id',
      phone: process.env.SEED_ADMIN_PHONE || '+6281200000001',
      password: process.env.SEED_ADMIN_PASSWORD || 'admin123456',
      role: ROLE_ADMIN,
    },
    {
      fullName: 'Moderator SIGAP',
      email: 'moderator@sigap.id',
      phone: '+6281200000002',
      password: 'moderator123456',
      role: ROLE_MODERATOR,
    },
    {
      fullName: 'Warga Contoh',
      email: 'warga@sigap.id',
      phone: '+6281200000003',
      password: 'warga123456',
      role: ROLE_USER,
    },
  ];

  for (const account of accounts) {
    let user = await userRepo.findOne({ where: { email: account.email }, withDeleted: true });
    if (!user) {
      user = await userRepo.save(
        userRepo.create({
          fullName: account.fullName,
          email: account.email,
          phone: account.phone,
          password: await argon2.hash(account.password),
          isVerified: true,
        }),
      );
      console.log(`Akun dibuat: ${account.email} (role ${account.role})`);
    }
    const role = await roleRepo.findOneByOrFail({ name: account.role });
    if (!(await userRoleRepo.exists({ where: { userId: user.id, roleId: role.id } }))) {
      await userRoleRepo.save(userRoleRepo.create({ userId: user.id, roleId: role.id }));
    }
  }
}

/** 3) Nomor darurat nasional dan layanan darurat dari data/emergency_services.seed.json */
async function seedServices(manager: EntityManager) {
  const file = readSeedFile<ServicesSeedFile>('emergency_services.seed.json');
  const hotlineRepo = manager.getRepository(NationalHotline);
  const serviceRepo = manager.getRepository(EmergencyService);

  for (const [index, h] of file.national_hotlines.entries()) {
    const existing = await hotlineRepo.findOne({ where: { number: h.number } });
    const values = {
      number: h.number,
      name: h.name,
      category: h.category,
      description: h.description ?? null,
      sortOrder: index,
    };
    await hotlineRepo.save(existing ? Object.assign(existing, values) : hotlineRepo.create(values));
  }

  let created = 0;
  let updated = 0;
  for (const s of file.services) {
    const values = {
      extId: s.id,
      name: s.name,
      category: s.category,
      phone: s.phone_number || '',
      phoneVerified: s.phone_verified === true,
      address: s.address ?? null,
      city: s.regency ?? null,
      district: s.district ?? null,
      latitude: s.latitude ?? null,
      longitude: s.longitude ?? null,
      coordQuality: s.coord_quality ?? null,
      is24h: s.is_24h === true,
      source: s.source_ref || s.source || 'seed',
      verifiedAt: file._meta?.prepared ?? null,
      statusVerifikasi: s.phone_verified ? 'terverifikasi' : 'belum_verifikasi',
      isActive: true,
    };
    const existing = await serviceRepo.findOne({ where: { extId: s.id }, withDeleted: true });
    if (existing) {
      // Data seed menjadi acuan: nomor, alamat, dan koordinat mengikuti isi file
      await serviceRepo.save(Object.assign(existing, values, { deletedAt: null }));
      updated++;
    } else {
      await serviceRepo.save(serviceRepo.create(values));
      created++;
    }
  }
  console.log(
    `Layanan darurat: ${created} baru, ${updated} diperbarui (total di file: ${file.services.length}); ` +
      `nomor nasional: ${file.national_hotlines.length}`,
  );
}

/** 4) Panduan P3K dari data/first_aid.seed.json */
async function seedFirstAid(manager: EntityManager) {
  const file = readSeedFile<FirstAidSeedFile>('first_aid.seed.json');
  const repo = manager.getRepository(FirstAidGuide);

  const upsertGuide = async (
    topic: string,
    keywords: string[],
    steps: { title: string; description: string }[],
    isDefault: boolean,
    sortOrder: number,
  ) => {
    const existing = await repo.findOne({ where: { topic } });
    const values = { topic, keywords, steps, isDefault, sortOrder };
    await repo.save(existing ? Object.assign(existing, values) : repo.create(values));
  };

  for (const [index, g] of file.guides.entries()) {
    await upsertGuide(g.topic, g.keys, g.steps, false, index);
  }
  await upsertGuide(file.default.topic, [], file.default.steps, true, 999);
  console.log(`Panduan P3K: ${file.guides.length + 1} panduan`);
}

/** Menjalankan seluruh seeder di dalam satu transaksi (gagal satu = batal semua) */
async function main() {
  await dataSource.initialize();
  try {
    await dataSource.transaction(async (manager) => {
      await seedRbac(manager);
      await seedUsers(manager);
      await seedServices(manager);
      await seedFirstAid(manager);
    });
    console.log('Seeding selesai.');
  } finally {
    await dataSource.destroy();
  }
}

await main();
