import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { prisma } from '../config/db';
import { createTestListing, createTestUser, resetDatabase } from './helpers';

const app = createApp();

describe('Atomic claiming & pickup flow', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows only ONE NGO to win when two NGOs claim the same listing simultaneously', async () => {
    const restaurant = await createTestUser({
      email: 'donor@example.com',
      role: 'RESTAURANT',
      organizationName: 'Spice Garden',
    });
    const ngoA = await createTestUser({
      email: 'ngoa@example.com',
      role: 'NGO',
      organizationName: 'Hope Shelter',
    });
    const ngoB = await createTestUser({
      email: 'ngob@example.com',
      role: 'NGO',
      organizationName: 'Seva Trust',
    });

    const listingId = await createTestListing({
      restaurantId: restaurant.id,
      pickupDeadline: new Date(Date.now() + 2 * 60 * 60 * 1000),
    });

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/listings/${listingId}/claim`)
        .set('Authorization', `Bearer ${ngoA.token}`),
      request(app)
        .post(`/api/listings/${listingId}/claim`)
        .set('Authorization', `Bearer ${ngoB.token}`),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const winnerId = resA.status === 200 ? ngoA.id : ngoB.id;
    const saved = await prisma.foodListing.findUnique({ where: { id: listingId } });
    expect(saved?.status).toBe('CLAIMED');
    expect(saved?.claimedById).toBe(winnerId);
  });

  it('blocks unverified NGOs from claiming a listing', async () => {
    const restaurant = await createTestUser({
      email: 'donor2@example.com',
      role: 'RESTAURANT',
      organizationName: 'Bakery One',
    });
    const pendingNgo = await createTestUser({
      email: 'pending@example.com',
      role: 'NGO',
      organizationName: 'Pending Shelter',
      verificationStatus: 'PENDING',
    });

    const listingId = await createTestListing({
      restaurantId: restaurant.id,
      pickupDeadline: new Date(Date.now() + 2 * 60 * 60 * 1000),
    });

    const res = await request(app)
      .post(`/api/listings/${listingId}/claim`)
      .set('Authorization', `Bearer ${pendingNgo.token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_NOT_VERIFIED');
  });

  it('allows only the claiming NGO to mark a listing as picked up', async () => {
    const restaurant = await createTestUser({
      email: 'donor3@example.com',
      role: 'RESTAURANT',
      organizationName: 'Green Bowl',
    });
    const claimer = await createTestUser({
      email: 'claimer@example.com',
      role: 'NGO',
      organizationName: 'First NGO',
    });
    const otherNgo = await createTestUser({
      email: 'other@example.com',
      role: 'NGO',
      organizationName: 'Second NGO',
    });

    const listingId = await createTestListing({
      restaurantId: restaurant.id,
      claimedById: claimer.id,
      status: 'CLAIMED',
      pickupDeadline: new Date(Date.now() + 2 * 60 * 60 * 1000),
    });

    const forbidden = await request(app)
      .post(`/api/listings/${listingId}/pickup`)
      .set('Authorization', `Bearer ${otherNgo.token}`);
    expect(forbidden.status).toBe(403);

    const ok = await request(app)
      .post(`/api/listings/${listingId}/pickup`)
      .set('Authorization', `Bearer ${claimer.token}`);
    expect(ok.status).toBe(200);
    expect(ok.body.listing.status).toBe('PICKED_UP');
    expect(ok.body.listing.pickedUpAt).toBeTruthy();
  });
});
