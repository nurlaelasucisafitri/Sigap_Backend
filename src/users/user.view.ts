import { User } from './entities/user.entity.js';

/**
 * Bentuk data user yang dikirim ke client (format snake_case seperti kontrak API aplikasi mobile).
 * Password dan google_sub tidak pernah ikut dikirim.
 */
export function toUserView(user: User, roles: string[] = []) {
  return {
    id: user.id,
    full_name: user.fullName,
    phone_number: user.phone,
    email: user.email,
    is_verified: user.isVerified,
    is_active: user.isActive,
    roles,
    created_at: user.createdAt,
  };
}
