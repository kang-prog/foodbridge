import { env } from '../config/env';
import { refreshTokenRepository } from '../repositories/refreshToken.repository';
import { userRepository, type UpdateUserInput } from '../repositories/user.repository';
import type { SafeUserDTO } from '../types';
import {
  generateRefreshToken,
  hashPassword,
  hashRefreshToken,
  signAccessToken,
  verifyPassword,
} from '../utils/crypto';
import { AppError } from '../utils/errors';

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: SafeUserDTO;
}

async function issueSession(user: SafeUserDTO): Promise<AuthSessionResult> {
  const accessToken = signAccessToken({
    id: user.id,
    email: user.email,
    role: user.role,
    verificationStatus: user.verificationStatus,
  });

  const refreshToken = generateRefreshToken();
  const refreshExpiresAt = new Date(
    Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
  );

  await refreshTokenRepository.create(user.id, hashRefreshToken(refreshToken), refreshExpiresAt);

  return { accessToken, refreshToken, refreshExpiresAt, user };
}

export const authService = {
  async register(input: {
    email: string;
    password: string;
    role: 'RESTAURANT' | 'NGO';
    organizationName: string;
    contactName: string;
    phone?: string;
    address: string;
    latitude: number;
    longitude: number;
    notificationRadiusKm: number;
  }): Promise<AuthSessionResult> {
    const existing = await userRepository.findByEmailWithPassword(input.email);
    if (existing) {
      throw AppError.conflict('An account with this email already exists', 'EMAIL_TAKEN');
    }

    const passwordHash = await hashPassword(input.password);
    const user = await userRepository.createWithLocation({
      email: input.email,
      passwordHash,
      role: input.role,
      organizationName: input.organizationName,
      contactName: input.contactName,
      phone: input.phone,
      address: input.address,
      latitude: input.latitude,
      longitude: input.longitude,
      notificationRadiusKm: input.notificationRadiusKm,
    });

    return issueSession(user);
  },

  async login(email: string, password: string): Promise<AuthSessionResult> {
    const record = await userRepository.findByEmailWithPassword(email);
    if (!record) {
      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const valid = await verifyPassword(password, record.passwordHash);
    if (!valid) {
      throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    return issueSession(record.user);
  },

  async refresh(rawRefreshToken: string | undefined): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw AppError.unauthorized('Missing refresh token', 'MISSING_REFRESH_TOKEN');
    }

    const tokenHash = hashRefreshToken(rawRefreshToken);
    const stored = await refreshTokenRepository.findActiveByHash(tokenHash);
    if (!stored) {
      throw AppError.unauthorized('Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
    }

    // Rotate refresh token: revoke the presented token before issuing a replacement
    await refreshTokenRepository.revokeById(stored.id);

    const user = await userRepository.findSafeById(stored.userId);
    if (!user) {
      throw AppError.unauthorized('Account no longer exists');
    }

    return issueSession(user);
  },

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    await refreshTokenRepository.revokeByHash(hashRefreshToken(rawRefreshToken));
  },

  async getMe(userId: string): Promise<SafeUserDTO> {
    const user = await userRepository.findSafeById(userId);
    if (!user) {
      throw AppError.notFound('User account not found');
    }
    return user;
  },

  async updateMe(userId: string, input: UpdateUserInput): Promise<SafeUserDTO> {
    const updated = await userRepository.updateProfile(userId, input);
    if (!updated) {
      throw AppError.notFound('User account not found');
    }
    return updated;
  },
};
