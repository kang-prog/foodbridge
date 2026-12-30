import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { prisma } from '../config/db';
import { runExpirySweep } from '../jobs/expiryJob';
import { createTestListing, createTestUser, resetDatabase } from './helpers';

const app = createApp();

describe('Listing expiry & PostGIS filtering', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('prevents claiming and hides an expired listing even before the sweep job runs', async () => {
    const restaurant = await createTestUser({
      email: 'donor-exp@example.com',
      role: 'RESTAURANT',
      organizationName: 'Late Diner',
    });
    const ngo = await createTestUser({
      email: 'ngo-exp@example.com',
      role: 'NGO',
      organizationName: 'Rescue Group',
      latitude: 12.9719,
      longitude: 77.6412,
    });

    const expiredId = await createTestListing({
      restaurantId: restaurant.id,
      pickupDeadline: new Date(Date.now() - 5 * 60 * 1000),
      latitude: 12.9719,
      longitude: 77.6412,
    });

    const claimRes = await request(app)
      .post(`/api/listings/${expiredId}/claim`)
      .set('Authorization', `Bearer ${ngo.token}`);
    expect(claimRes.status).toBe(410);
    expect(claimRes.body.error.code).toBe('LISTING_EXPIRED');

    const nearbyRes = await request(app)
      .get('/api/listings/nearby?lat=12.9719&lng=77.6412&radiusKm=10')
      .set('Authorization', `Bearer ${ngo.token}`);
    expect(nearbyRes.status).toBe(200);
    expect(nearbyRes.body.listings).toHaveLength(0);
  });

  it('transitions overdue AVAILABLE and CLAIMED listings to EXPIRED during sweep', async () => {
    const restaurant = await createTestUser({
      email: 'donor-sweep@example.com',
      role: 'RESTAURANT',
      organizationName: 'Sunset Cafe',
    });
    const ngo = await createTestUser({
      email: 'ngo-sweep@example.com',
      role: 'NGO',
      organizationName: 'City Pantry',
    });

    const expiredAvailable = await createTestListing({
      restaurantId: restaurant.id,
      status: 'AVAILABLE',
      pickupDeadline: new Date(Date.now() - 60_000),
    });
    const expiredClaimed = await createTestListing({
      restaurantId: restaurant.id,
      claimedById: ngo.id,
      status: 'CLAIMED',
      pickupDeadline: new Date(Date.now() - 60_000),
    });
    const activeAvailable = await createTestListing({
      restaurantId: restaurant.id,
      status: 'AVAILABLE',
      pickupDeadline: new Date(Date.now() + 60 * 60_000),
    });

    const sweptCount = await runExpirySweep();
    expect(sweptCount).toBe(2);

    const rows = await prisma.foodListing.findMany({
      where: { id: { in: [expiredAvailable, expiredClaimed, activeAvailable] } },
      select: { id: true, status: true, expiredAt: true },
    });

    const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(byId[expiredAvailable].status).toBe('EXPIRED');
    expect(byId[expiredAvailable].expiredAt).toBeTruthy();
    expect(byId[expiredClaimed].status).toBe('EXPIRED');
    expect(byId[activeAvailable].status).toBe('AVAILABLE');
  });
});
