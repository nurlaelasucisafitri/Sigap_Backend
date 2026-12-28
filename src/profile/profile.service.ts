import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { normalizePhone } from '../common/utils/phone.util.js';
import { User } from '../users/entities/user.entity.js';
import { toUserView } from '../users/user.view.js';
import { EmergencyContactDto, UpdateProfileDto } from './dto/profile.dto.js';
import { EmergencyContact } from './entities/emergency-contact.entity.js';

const contactView = (c: EmergencyContact) => ({
  id: c.id,
  name: c.name,
  phone_number: c.phone,
  relation: c.relation,
});

/** Layanan profil sendiri dan kontak darurat pribadi. Selalu bekerja pada data milik user yang login. */
@Injectable()
export class ProfileService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(EmergencyContact) private readonly contacts: Repository<EmergencyContact>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  async me(userId: string) {
    const user = await this.users.findOneByOrFail({ id: userId });
    const roles: { name: string }[] = await this.dataSource.query(
      `SELECT r.name FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 ORDER BY r.name`,
      [userId],
    );
    const contacts = await this.contacts.find({ where: { userId }, order: { createdAt: 'ASC' } });
    return {
      ...toUserView(user, roles.map((r) => r.name)),
      emergency_contacts: contacts.map(contactView),
    };
  }

  async updateMe(userId: string, dto: UpdateProfileDto) {
    const user = await this.users.findOneByOrFail({ id: userId });
    if (dto.full_name !== undefined) user.fullName = dto.full_name.trim();
    if (dto.email !== undefined) {
      const email = dto.email.trim().toLowerCase();
      const owner = await this.users.findOne({ where: { email }, withDeleted: true });
      if (owner && owner.id !== userId) throw new ConflictException('Email sudah dipakai.');
      user.email = email;
    }
    if (dto.address !== undefined) user.address = dto.address.trim() || null;
    if (dto.birth_date !== undefined) user.birthDate = dto.birth_date.slice(0, 10);
    if (dto.gender !== undefined) user.gender = dto.gender;
    await this.users.save(user);
    return this.me(userId);
  }

  async listContacts(userId: string) {
    const contacts = await this.contacts.find({ where: { userId }, order: { createdAt: 'ASC' } });
    return contacts.map(contactView);
  }

  private parseContact(dto: EmergencyContactDto) {
    const phone = normalizePhone(dto.phone_number);
    if (!phone) throw new BadRequestException('Nomor HP kontak darurat tidak valid (gunakan +62 atau 08...).');
    return { name: dto.name.trim(), phone, relation: dto.relation?.trim() || null };
  }

  async addContact(userId: string, dto: EmergencyContactDto) {
    const saved = await this.contacts.save(
      this.contacts.create({ userId, ...this.parseContact(dto) }),
    );
    return contactView(saved);
  }

  async updateContact(userId: string, id: string, dto: EmergencyContactDto) {
    const contact = await this.contacts.findOne({ where: { id, userId } });
    if (!contact) throw new NotFoundException('Kontak darurat tidak ditemukan.');
    Object.assign(contact, this.parseContact(dto));
    return contactView(await this.contacts.save(contact));
  }

  async removeContact(userId: string, id: string) {
    const result = await this.contacts.delete({ id, userId });
    if (!result.affected) throw new NotFoundException('Kontak darurat tidak ditemukan.');
    return null;
  }
}
