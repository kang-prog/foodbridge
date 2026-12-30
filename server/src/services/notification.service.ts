import { notificationRepository } from '../repositories/notification.repository';
import { AppError } from '../utils/errors';

export const notificationService = {
  async list(userId: string, page: number, limit: number) {
    const { notifications, total, unreadCount } = await notificationRepository.listForUser(
      userId,
      page,
      limit
    );
    return {
      notifications,
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  async markRead(id: string, userId: string) {
    const updated = await notificationRepository.markRead(id, userId);
    if (!updated) {
      throw AppError.notFound('Notification not found');
    }
  },

  async markAllRead(userId: string) {
    await notificationRepository.markAllRead(userId);
  },
};
