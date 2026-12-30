import type { NotificationType } from '@prisma/client';
import { prisma } from '../config/db';

export const notificationRepository = {
  async create(input: {
    userId: string;
    listingId?: string | null;
    type: NotificationType;
    title: string;
    message: string;
  }) {
    return prisma.notification.create({
      data: {
        userId: input.userId,
        listingId: input.listingId ?? null,
        type: input.type,
        title: input.title,
        message: input.message,
      },
    });
  },

  async createMany(
    items: Array<{
      userId: string;
      listingId?: string | null;
      type: NotificationType;
      title: string;
      message: string;
    }>
  ) {
    if (items.length === 0) return;
    await prisma.notification.createMany({ data: items });
  },

  async listForUser(userId: string, page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.notification.count({ where: { userId } }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return { notifications, total, unreadCount };
  },

  async markRead(id: string, userId: string) {
    const result = await prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    return result.count > 0;
  },

  async markAllRead(userId: string) {
    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  },
};
