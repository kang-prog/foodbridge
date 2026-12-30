import { randomUUID } from 'node:crypto';
import type { FoodType, ListingStatus, VerificationStatus } from '@prisma/client';
import { prisma } from '../config/db';
import { hashPassword, signAccessToken } from '../utils/crypto';

export async function resetDatabase() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "notifications", "refresh_tokens", "food_listings", "users" RESTART IDENTITY CASCADE'
  );
}

export async function createTestUser(opts: {
  email: string;
  password?: string;
  role: 'RESTAURANT' | 'NGO' | 'ADMIN';
  organizationName: string;
  latitude?: number;
  longitude?: number;
  verificationStatus?: VerificationStatus;
  notificationRadiusKm?: number;
}) {
  const id = randomUUID();
  const password = opts.password ?? 'Password123!';
  const passwordHash = await hashPassword(password);
  const verificationStatus = opts.verificationStatus ?? 'VERIFIED';
  const radius = opts.notificationRadiusKm ?? 10;

  if (opts.role === 'ADMIN') {
    await prisma.$executeRaw`
      INSERT INTO "users" (
        "id", "email", "password_hash", "role", "organization_name", "contact_name",
        "address", "location", "notification_radius_km", "verification_status"
      )
      VALUES (
        ${id}::uuid, ${opts.email}, ${passwordHash}, 'ADMIN'::"UserRole",
        ${opts.organizationName}, 'Test Admin', 'Admin HQ', NULL, ${radius},
        'VERIFIED'::"VerificationStatus"
      )
    `;
  } else {
    const lat = opts.latitude ?? 12.9716;
    const lng = opts.longitude ?? 77.5946;
    await prisma.$executeRaw`
      INSERT INTO "users" (
        "id", "email", "password_hash", "role", "organization_name", "contact_name",
        "address", "location", "notification_radius_km", "verification_status"
      )
      VALUES (
        ${id}::uuid, ${opts.email}, ${passwordHash}, ${opts.role}::"UserRole",
        ${opts.organizationName}, 'Test Contact', '123 Test St',
        ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
        ${radius}, ${verificationStatus}::"VerificationStatus"
      )
    `;
  }

  const token = signAccessToken({
    id,
    email: opts.email,
    role: opts.role,
    verificationStatus,
  });

  return { id, email: opts.email, password, token };
}

export async function createTestListing(opts: {
  restaurantId: string;
  claimedById?: string | null;
  title?: string;
  foodType?: FoodType;
  quantityKg?: number;
  estimatedMeals?: number;
  latitude?: number;
  longitude?: number;
  pickupDeadline: Date;
  status?: ListingStatus;
}) {
  const id = randomUUID();
  const status = opts.status ?? 'AVAILABLE';
  const claimedAt = status === 'CLAIMED' || status === 'PICKED_UP' ? new Date() : null;
  const pickedUpAt = status === 'PICKED_UP' ? new Date() : null;

  await prisma.$executeRaw`
    INSERT INTO "food_listings" (
      "id", "restaurant_id", "claimed_by_id", "title", "food_type",
      "quantity_kg", "estimated_meals", "pickup_address", "location",
      "pickup_deadline", "status", "claimed_at", "picked_up_at"
    )
    VALUES (
      ${id}::uuid,
      ${opts.restaurantId}::uuid,
      ${opts.claimedById ?? null}::uuid,
      ${opts.title ?? 'Surplus Meal Trays'},
      ${opts.foodType ?? 'COOKED_MEALS'}::"FoodType",
      ${opts.quantityKg ?? 10},
      ${opts.estimatedMeals ?? 25},
      'Test Pickup Address',
      ST_SetSRID(ST_MakePoint(${opts.longitude ?? 77.6412}, ${opts.latitude ?? 12.9719}), 4326)::geography,
      ${opts.pickupDeadline},
      ${status}::"ListingStatus",
      ${claimedAt},
      ${pickedUpAt}
    )
  `;

  return id;
}
