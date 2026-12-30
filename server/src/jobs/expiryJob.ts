import { NotificationType } from '@prisma/client';
import { logger } from '../config/logger';
import { listingRepository } from '../repositories/listing.repository';
import { notificationRepository } from '../repositories/notification.repository';
import { emitToRole, emitToUser } from '../realtime/socket';

let sweepTimer: NodeJS.Timeout | null = null;
let isSweeping = false;

export async function runExpirySweep(): Promise<number> {
  if (isSweeping) return 0;
  isSweeping = true;

  try {
    const expired = await listingRepository.expireOverdueListings();
    if (expired.length === 0) return 0;

    logger.info({ count: expired.length }, 'Expired overdue food listings');

    const notifications = expired.flatMap((item) => {
      const rows = [
        {
          userId: item.restaurantId,
          listingId: item.id,
          type: NotificationType.LISTING_EXPIRED,
          title: 'Listing expired',
          message: `"${item.title}" passed its pickup deadline and was marked expired.`,
        },
      ];
      if (item.claimedById) {
        rows.push({
          userId: item.claimedById,
          listingId: item.id,
          type: NotificationType.LISTING_EXPIRED,
          title: 'Claimed pickup expired',
          message: `The pickup window for "${item.title}" has closed.`,
        });
      }
      return rows;
    });

    await notificationRepository.createMany(notifications);

    const listingIds = expired.map((item) => item.id);
    emitToRole('ngo', 'listing:expired', { listingIds });
    emitToRole('admin', 'listing:expired', { listingIds });

    for (const item of expired) {
      emitToUser(item.restaurantId, 'listing:expired', { listingIds: [item.id] });
      if (item.claimedById) {
        emitToUser(item.claimedById, 'listing:expired', { listingIds: [item.id] });
      }
    }

    return expired.length;
  } catch (err) {
    logger.error({ err }, 'Expiry sweep failed');
    return 0;
  } finally {
    isSweeping = false;
  }
}

export function startExpiryJob(intervalSeconds: number): void {
  if (sweepTimer) return;
  sweepTimer = setInterval(() => {
    void runExpirySweep();
  }, intervalSeconds * 1000);
  sweepTimer.unref();
  logger.info({ intervalSeconds }, 'Started listing expiry sweep job');
}

export function stopExpiryJob(): void {
  if (!sweepTimer) return;
  clearInterval(sweepTimer);
  sweepTimer = null;
}
