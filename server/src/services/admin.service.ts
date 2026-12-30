import { NotificationType, type UserRole, type VerificationStatus } from '@prisma/client';
import { emitToUser } from '../realtime/socket';
import { notificationRepository } from '../repositories/notification.repository';
import { statsRepository } from '../repositories/stats.repository';
import { userRepository } from '../repositories/user.repository';
import { AppError } from '../utils/errors';

export const adminService = {
  async listUsers(params: {
    role?: UserRole;
    verificationStatus?: VerificationStatus;
    search?: string;
    page: number;
    limit: number;
  }) {
    const { users, total } = await userRepository.listForAdmin(params);
    return {
      users,
      pagination: {
        page: params.page,
        limit: params.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / params.limit)),
      },
    };
  },

  async updateVerification(
    targetUserId: string,
    adminId: string,
    status: 'VERIFIED' | 'REJECTED'
  ) {
    const updated = await userRepository.setVerificationStatus(targetUserId, adminId, status);
    if (!updated) {
      throw AppError.notFound('Partner account not found or cannot modify an admin account');
    }

    await notificationRepository.create({
      userId: updated.id,
      type: NotificationType.ACCOUNT_STATUS,
      title: status === 'VERIFIED' ? 'Account verified!' : 'Verification update',
      message:
        status === 'VERIFIED'
          ? 'Your organization has been verified. You can now post or claim surplus food listings.'
          : 'Your verification request was not approved. Please review your organization details.',
    });

    emitToUser(updated.id, 'account:verified', {
      verificationStatus: updated.verificationStatus,
      verifiedAt: updated.verifiedAt,
    });

    return updated;
  },

  async getStats() {
    return statsRepository.getAdminStats();
  },

  async getPublicImpact() {
    return statsRepository.getPublicImpact();
  },
};
