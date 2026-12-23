import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { DataSource, IsNull, Repository } from 'typeorm';
import { OtpPurpose } from '../config/enum.js';
import { ROLE_USER } from '../common/constants/rbac.constants.js';
import { ApiResponse } from '../common/http/api-response.js';
import { normalizePhone } from '../common/utils/phone.util.js';
import { parseDurationSeconds } from '../common/utils/time.util.js';
import { EmergencyContact } from '../profile/entities/emergency-contact.entity.js';
import { Role } from '../roles/entities/role.entity.js';
import { UserRole } from '../roles/entities/user-role.entity.js';
import { User } from '../users/entities/user.entity.js';
import { toUserView } from '../users/user.view.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { GoogleAuthService } from './google-auth.service.js';
import { OtpService } from './otp.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResendOtpDto, VerifyOtpDto } from './dto/verify-otp.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { GoogleLoginDto } from './dto/google-login.dto.js';
import {
  ForgotPasswordDto,
  LogoutDto,
  PasswordRecoveryDto,
  RefreshTokenDto,
} from './dto/refresh-token.dto.js';

/**
 * Layanan autentikasi SIGAP: pendaftaran + verifikasi OTP, login (password / Google),
 * refresh token (dengan rotasi), logout, dan pemulihan password.
 * Seluruh hak akses TIDAK ditentukan di sini, melainkan oleh role/permission di database (RBAC).
 */
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(RefreshToken) private readonly refreshTokens: Repository<RefreshToken>,
    @InjectRepository(EmergencyContact) private readonly contacts: Repository<EmergencyContact>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly otp: OtpService,
    private readonly google: GoogleAuthService,
  ) {}

  // ---------------------------------------------------------------- pendaftaran

  /** Mendaftarkan akun baru (belum terverifikasi) dan mengirim kode OTP */
  async register(dto: RegisterDto) {
    const phone = normalizePhone(dto.phone_number);
    if (!phone) {
      throw new BadRequestException('Nomor HP tidak valid. Gunakan format +62 atau 08...');
    }
    let contact: { name: string; phone: string; relation: string | null } | null = null;
    if (dto.emergency_contact) {
      const contactPhone = normalizePhone(dto.emergency_contact.phone_number);
      if (!contactPhone) {
        throw new BadRequestException('Nomor HP kontak darurat tidak valid.');
      }
      contact = {
        name: dto.emergency_contact.name.trim(),
        phone: contactPhone,
        relation: dto.emergency_contact.relation?.trim() || null,
      };
    }
    const email = dto.email ? dto.email.trim().toLowerCase() : null;

    const existing = await this.users.findOne({ where: { phone }, withDeleted: true });
    if (existing && (existing.isVerified || existing.deletedAt)) {
      throw new ConflictException('Nomor HP sudah terdaftar.');
    }
    if (email) {
      const emailOwner = await this.users.findOne({ where: { email }, withDeleted: true });
      if (emailOwner && emailOwner.id !== existing?.id) {
        throw new ConflictException('Email sudah terdaftar.');
      }
    }

    const passwordHash = await argon2.hash(dto.password);
    const userId = await this.dataSource.transaction(async (manager) => {
      // Pendaftaran ulang akun yang belum pernah diverifikasi: data lama diganti
      if (existing) await manager.delete(User, { id: existing.id });

      const role = await manager.findOne(Role, { where: { name: ROLE_USER } });
      if (!role) {
        throw new InternalServerErrorException(
          'Role "user" belum ada. Jalankan seeder: npm run seed',
        );
      }
      const user = await manager.save(
        manager.create(User, {
          fullName: dto.full_name.trim(),
          phone,
          email,
          password: passwordHash,
          isVerified: false,
        }),
      );
      await manager.save(manager.create(UserRole, { userId: user.id, roleId: role.id }));
      if (contact) {
        await manager.save(manager.create(EmergencyContact, { userId: user.id, ...contact }));
      }
      return user.id;
    });

    const code = await this.otp.issue(userId, OtpPurpose.REGISTER, 'sms');
    return new ApiResponse(
      {
        user_id: userId,
        otp_expires_in_seconds: OtpService.TTL_SECONDS,
        ...(this.otp.devMode && { dev_otp: code }),
      },
      { message: 'Registrasi berhasil, kode OTP telah dikirim.' },
    );
  }

  /** Memverifikasi OTP pendaftaran lalu langsung memberi token login */
  async verifyOtp(dto: VerifyOtpDto) {
    const phone = normalizePhone(dto.phone_number);
    const user = phone ? await this.users.findOne({ where: { phone } }) : null;
    if (!user) throw new NotFoundException('Pengguna tidak ditemukan.');

    await this.otp.verify(user.id, OtpPurpose.REGISTER, dto.otp_code);
    await this.users.update({ id: user.id }, { isVerified: true });
    user.isVerified = true;
    return this.authResponse(user, 'Verifikasi berhasil.');
  }

  /** Mengirim ulang kode OTP pendaftaran */
  async resendOtp(dto: ResendOtpDto) {
    const phone = normalizePhone(dto.phone_number);
    const user = phone ? await this.users.findOne({ where: { phone } }) : null;
    if (!user || user.isVerified) {
      throw new NotFoundException('Akun tidak ditemukan atau sudah terverifikasi.');
    }
    const code = await this.otp.issue(user.id, OtpPurpose.REGISTER, dto.channel ?? 'sms');
    return new ApiResponse(
      {
        otp_expires_in_seconds: OtpService.TTL_SECONDS,
        ...(this.otp.devMode && { dev_otp: code }),
      },
      { message: 'Kode OTP telah dikirim ulang.' },
    );
  }

  // ---------------------------------------------------------------------- login

  /** Login memakai nomor HP atau email + password */
  async login(dto: LoginDto) {
    const user = await this.findByIdentifier(dto.identifier, true);
    const passwordOk =
      !!user && (await argon2.verify(user.password, dto.password).catch(() => false));
    if (!user || !passwordOk) {
      throw new UnauthorizedException('Nomor HP/email atau password salah.');
    }
    if (!user.isActive) {
      throw new ForbiddenException('Akun dinonaktifkan. Hubungi admin.');
    }
    if (!user.isVerified) {
      throw new ForbiddenException('Akun belum diverifikasi. Selesaikan verifikasi OTP.');
    }
    return this.authResponse(user, 'Login berhasil.');
  }

  /** Login/daftar dengan Google. Mengembalikan token yang sama seperti login biasa. */
  async loginWithGoogle(dto: GoogleLoginDto) {
    if (!dto.id_token && !dto.access_token) {
      throw new BadRequestException('Token Google wajib dikirim.');
    }
    const identity = await this.google.verify({
      idToken: dto.id_token,
      accessToken: dto.access_token,
    });

    let user = await this.users.findOne({ where: { googleSub: identity.sub } });
    let isNew = false;

    if (!user) {
      const sameEmail = await this.users
        .createQueryBuilder('user')
        .addSelect('user.password')
        .where('user.email = :email', { email: identity.email })
        .getOne();

      if (sameEmail) {
        // Email sudah dipakai akun password. Digabung hanya jika pemiliknya membuktikan dengan
        // password akun SIGAP-nya (mencegah pengambilalihan akun lewat email yang sama).
        if (sameEmail.googleSub) {
          throw new ConflictException('Email ini sudah terhubung dengan akun Google lain.');
        }
        if (!dto.link_password) {
          throw new ConflictException({
            message:
              'Email ini sudah terdaftar di SIGAP. Masukkan password akun SIGAP untuk menghubungkan Google.',
            code: 'LINK_REQUIRES_PASSWORD',
          });
        }
        const ok = await argon2.verify(sameEmail.password, dto.link_password).catch(() => false);
        if (!ok) throw new UnauthorizedException('Password akun SIGAP salah.');
        await this.users.update({ id: sameEmail.id }, { googleSub: identity.sub, isVerified: true });
        user = await this.users.findOneByOrFail({ id: sameEmail.id });
      } else {
        const name = (identity.name || dto.display_name || identity.email.split('@')[0]).trim();
        // Akun Google tidak punya password: isi dengan hash acak yang tidak bisa ditebak
        const unusable = await argon2.hash(randomBytes(32).toString('hex'));
        user = await this.dataSource.transaction(async (manager) => {
          const role = await manager.findOne(Role, { where: { name: ROLE_USER } });
          if (!role) {
            throw new InternalServerErrorException(
              'Role "user" belum ada. Jalankan seeder: npm run seed',
            );
          }
          const created = await manager.save(
            manager.create(User, {
              fullName: name,
              phone: null,
              email: identity.email,
              password: unusable,
              isVerified: true,
              googleSub: identity.sub,
            }),
          );
          await manager.save(manager.create(UserRole, { userId: created.id, roleId: role.id }));
          return created;
        });
        isNew = true;
      }
    }
    if (!user.isActive) throw new ForbiddenException('Akun dinonaktifkan. Hubungi admin.');

    const hasContact = (await this.contacts.count({ where: { userId: user.id } })) > 0;
    return this.authResponse(user, 'Login Google berhasil.', {
      is_new_user: isNew,
      has_emergency_contact: hasContact,
    });
  }

  // ------------------------------------------------------- refresh / logout / me

  /** Menukar refresh token menjadi access token baru (refresh token ikut diganti/rotasi) */
  async refresh(dto: RefreshTokenDto) {
    const [id, secret] = dto.refresh_token.split('.');
    const record = id && secret
      ? await this.refreshTokens.findOne({ where: { id, revokedAt: IsNull() } }).catch(() => null)
      : null;
    const valid =
      !!record &&
      record.expiresAt.getTime() > Date.now() &&
      (await argon2.verify(record.tokenHash, secret).catch(() => false));
    if (!record || !valid) {
      throw new UnauthorizedException('Refresh token tidak valid atau kedaluwarsa.');
    }
    const user = await this.users.findOne({ where: { id: record.userId } });
    if (!user || !user.isActive) throw new UnauthorizedException('Akun tidak ditemukan atau nonaktif.');

    await this.refreshTokens.update({ id: record.id }, { revokedAt: new Date() });
    return this.authResponse(user, 'Token berhasil diperbarui.');
  }

  /** Logout: mencabut refresh token tertentu, atau semua sesi aktif jika tidak disebutkan */
  async logout(userId: string, dto: LogoutDto) {
    if (dto.refresh_token) {
      const [id] = dto.refresh_token.split('.');
      if (id) {
        await this.refreshTokens
          .update({ id, userId, revokedAt: IsNull() }, { revokedAt: new Date() })
          .catch(() => undefined);
      }
    } else {
      await this.refreshTokens.update({ userId, revokedAt: IsNull() }, { revokedAt: new Date() });
    }
    return new ApiResponse(null, { message: 'Logout berhasil.' });
  }

  /** Profil singkat user yang sedang login beserta role dan permission-nya */
  async me(userId: string) {
    const user = await this.users.findOneByOrFail({ id: userId });
    const roles = await this.roleNames(userId);
    const permissions: { name: string }[] = await this.dataSource.query(
      `SELECT DISTINCT p.name FROM user_roles ur
         JOIN roles r ON r.id = ur.role_id AND r.is_active = true
         JOIN role_permissions rp ON rp.role_id = r.id
         JOIN permissions p ON p.id = rp.permission_id AND p.is_active = true
        WHERE ur.user_id = $1 ORDER BY p.name`,
      [userId],
    );
    return { ...toUserView(user, roles), permissions: permissions.map((p) => p.name) };
  }

  // ---------------------------------------------------------- pemulihan password

  /** Meminta kode OTP untuk mengatur ulang password (respons selalu sama agar akun tidak bisa ditebak) */
  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.findByIdentifier(dto.identifier, false);
    let devOtp: string | undefined;
    if (user && user.isActive) {
      const code = await this.otp.issue(user.id, OtpPurpose.RESET_PASSWORD, 'sms');
      if (this.otp.devMode) devOtp = code;
    }
    return new ApiResponse(
      {
        otp_expires_in_seconds: OtpService.TTL_SECONDS,
        ...(devOtp && { dev_otp: devOtp }),
      },
      { message: 'Jika akun terdaftar, kode OTP telah dikirim.' },
    );
  }

  /** Mengatur password baru memakai kode OTP, lalu mencabut semua sesi login lama */
  async passwordRecovery(dto: PasswordRecoveryDto) {
    const user = await this.findByIdentifier(dto.identifier, false);
    if (!user) throw new BadRequestException('Kode OTP salah atau kedaluwarsa.');
    await this.otp.verify(user.id, OtpPurpose.RESET_PASSWORD, dto.otp_code);
    await this.users.update({ id: user.id }, { password: await argon2.hash(dto.new_password) });
    await this.refreshTokens.update({ userId: user.id, revokedAt: IsNull() }, { revokedAt: new Date() });
    return new ApiResponse(null, { message: 'Password berhasil diubah. Silakan login.' });
  }

  // ---------------------------------------------------------------- utilitas

  private async findByIdentifier(identifier: string, withPassword: boolean): Promise<User | null> {
    const phone = normalizePhone(identifier);
    const qb = this.users.createQueryBuilder('user');
    if (withPassword) qb.addSelect('user.password');
    if (phone) qb.where('user.phone = :phone', { phone });
    else qb.where('user.email = :email', { email: identifier.trim().toLowerCase() });
    return qb.getOne();
  }

  private async roleNames(userId: string): Promise<string[]> {
    const rows: { name: string }[] = await this.dataSource.query(
      `SELECT r.name FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 ORDER BY r.name`,
      [userId],
    );
    return rows.map((row) => row.name);
  }

  /** Membuat access token (JWT) dan refresh token baru untuk sebuah user */
  private async issueTokens(user: User) {
    const accessToken = await this.jwtService.signAsync({ sub: user.id });

    const secret = randomBytes(32).toString('hex');
    const days = this.config.get<number>('REFRESH_TOKEN_EXPIRES_DAYS') ?? 30;
    const record = await this.refreshTokens.save(
      this.refreshTokens.create({
        userId: user.id,
        tokenHash: await argon2.hash(secret),
        expiresAt: new Date(Date.now() + days * 86400 * 1000),
      }),
    );
    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: parseDurationSeconds(this.config.get<string>('JWT_EXPIRES_IN') ?? '7d'),
      refresh_token: `${record.id}.${secret}`,
    };
  }

  /**
   * Response login/verifikasi. `data` berisi token lengkap (format dosen). Properti `token` dan `user`
   * juga disalin ke level atas karena dibaca langsung oleh aplikasi mobile SIGAP.
   */
  private async authResponse(user: User, message: string, extra: Record<string, unknown> = {}) {
    const tokens = await this.issueTokens(user);
    const view = toUserView(user, await this.roleNames(user.id));
    return new ApiResponse(
      { ...tokens, user: view },
      { message, extra: { token: tokens.access_token, user: view, ...extra } },
    );
  }
}
