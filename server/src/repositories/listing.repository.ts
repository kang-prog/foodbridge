import { randomUUID } from 'node:crypto';
import type { FoodType, ListingStatus } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';

export interface ListingDTO {
  id: string;
  restaurantId: string;
  restaurantName: string;
  restaurantPhone: string | null;
  claimedById: string | null;
  claimedByName: string | null;
  title: string;
  description: string | null;
  foodType: FoodType;
  quantityKg: number;
  estimatedMeals: number;
  photoUrl: string | null;
  pickupAddress: string;
  latitude: number;
  longitude: number;
  pickupDeadline: string;
  status: ListingStatus;
  claimedAt: string | null;
  pickedUpAt: string | null;
  expiredAt: string | null;
  createdAt: string;
  distanceKm?: number;
  minutesRemaining?: number;
  matchScore?: number;
}

interface RawListingRow {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  restaurant_phone: string | null;
  claimed_by_id: string | null;
  claimed_by_name: string | null;
  title: string;
  description: string | null;
  food_type: FoodType;
  quantity_kg: number;
  estimated_meals: number;
  photo_url: string | null;
  pickup_address: string;
  latitude: number;
  longitude: number;
  pickup_deadline: Date;
  status: ListingStatus;
  claimed_at: Date | null;
  picked_up_at: Date | null;
  expired_at: Date | null;
  created_at: Date;
  distance_meters?: number;
  minutes_remaining?: number;
  match_score?: number;
}

function mapListingRow(row: RawListingRow): ListingDTO {
  // Reflect real-time expiration on read even before the next sweep tick
  const effectiveStatus: ListingStatus =
    (row.status === 'AVAILABLE' || row.status === 'CLAIMED') &&
    row.pickup_deadline.getTime() <= Date.now()
      ? 'EXPIRED'
      : row.status;

  const dto: ListingDTO = {
    id: row.id,
    restaurantId: row.restaurant_id,
    restaurantName: row.restaurant_name,
    restaurantPhone: row.restaurant_phone,
    claimedById: row.claimed_by_id,
    claimedByName: row.claimed_by_name,
    title: row.title,
    description: row.description,
    foodType: row.food_type,
    quantityKg: Number(row.quantity_kg),
    estimatedMeals: Number(row.estimated_meals),
    photoUrl: row.photo_url,
    pickupAddress: row.pickup_address,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    pickupDeadline: row.pickup_deadline.toISOString(),
    status: effectiveStatus,
    claimedAt: row.claimed_at ? row.claimed_at.toISOString() : null,
    pickedUpAt: row.picked_up_at ? row.picked_up_at.toISOString() : null,
    expiredAt: row.expired_at ? row.expired_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
  };

  if (row.distance_meters !== undefined) {
    dto.distanceKm = Math.round((Number(row.distance_meters) / 1000) * 100) / 100;
  }
  if (row.minutes_remaining !== undefined) {
    dto.minutesRemaining = Math.max(0, Math.round(Number(row.minutes_remaining)));
  }
  if (row.match_score !== undefined) {
    dto.matchScore = Math.round(Number(row.match_score));
  }

  return dto;
}

const listingSelectColumns = Prisma.sql`
  l."id",
  l."restaurant_id",
  r."organization_name" AS "restaurant_name",
  r."phone" AS "restaurant_phone",
  l."claimed_by_id",
  c."organization_name" AS "claimed_by_name",
  l."title",
  l."description",
  l."food_type",
  l."quantity_kg",
  l."estimated_meals",
  l."photo_url",
  l."pickup_address",
  ST_Y(l."location"::geometry)::float8 AS "latitude",
  ST_X(l."location"::geometry)::float8 AS "longitude",
  l."pickup_deadline",
  l."status",
  l."claimed_at",
  l."picked_up_at",
  l."expired_at",
  l."created_at"
`;

export interface CreateListingInput {
  restaurantId: string;
  title: string;
  description?: string;
  foodType: FoodType;
  quantityKg: number;
  estimatedMeals: number;
  photoUrl?: string | null;
  pickupAddress: string;
  latitude: number;
  longitude: number;
  pickupDeadline: Date;
}

export type ClaimResult =
  | { outcome: 'CLAIMED'; listing: ListingDTO }
  | { outcome: 'NOT_FOUND' }
  | { outcome: 'EXPIRED' }
  | { outcome: 'ALREADY_CLAIMED' };

export type PickupResult =
  | { outcome: 'PICKED_UP'; listing: ListingDTO }
  | { outcome: 'NOT_FOUND' }
  | { outcome: 'NOT_CLAIMER' }
  | { outcome: 'EXPIRED' }
  | { outcome: 'INVALID_STATUS'; status: ListingStatus };

export interface ExpiredListingEvent {
  id: string;
  title: string;
  restaurantId: string;
  claimedById: string | null;
}

export const listingRepository = {
  async create(input: CreateListingInput): Promise<ListingDTO> {
    const id = randomUUID();
    await prisma.$executeRaw`
      INSERT INTO "food_listings" (
        "id", "restaurant_id", "title", "description", "food_type",
        "quantity_kg", "estimated_meals", "photo_url", "pickup_address",
        "location", "pickup_deadline", "status", "created_at", "updated_at"
      )
      VALUES (
        ${id}::uuid,
        ${input.restaurantId}::uuid,
        ${input.title},
        ${input.description ?? null},
        ${input.foodType}::"FoodType",
        ${input.quantityKg},
        ${input.estimatedMeals},
        ${input.photoUrl ?? null},
        ${input.pickupAddress},
        ST_SetSRID(ST_MakePoint(${input.longitude}, ${input.latitude}), 4326)::geography,
        ${input.pickupDeadline},
        'AVAILABLE'::"ListingStatus",
        NOW(),
        NOW()
      )
    `;

    const created = await this.findById(id);
    if (!created) {
      throw new Error('Failed to load newly created listing');
    }
    return created;
  },

  async findById(id: string): Promise<ListingDTO | null> {
    const rows = await prisma.$queryRaw<RawListingRow[]>`
      SELECT ${listingSelectColumns}
      FROM "food_listings" l
      INNER JOIN "users" r ON r."id" = l."restaurant_id"
      LEFT JOIN "users" c ON c."id" = l."claimed_by_id"
      WHERE l."id" = ${id}::uuid
      LIMIT 1
    `;
    return rows[0] ? mapListingRow(rows[0]) : null;
  },

  /**
   * Matches AVAILABLE, non-expired listings within radiusMeters using PostGIS
   * ST_DWithin (GiST-indexed), ranked by 60% proximity + 40% pickup urgency.
   */
  async findNearby(params: {
    latitude: number;
    longitude: number;
    radiusKm: number;
    foodType?: FoodType;
    page: number;
    limit: number;
  }): Promise<{ listings: ListingDTO[]; total: number }> {
    const radiusMeters = params.radiusKm * 1000;
    const offset = (params.page - 1) * params.limit;
    const foodTypeFilter = params.foodType
      ? Prisma.sql`AND l."food_type" = ${params.foodType}::"FoodType"`
      : Prisma.empty;
    const originPoint = Prisma.sql`ST_SetSRID(ST_MakePoint(${params.longitude}, ${params.latitude}), 4326)::geography`;

    const [rows, countRows] = await Promise.all([
      prisma.$queryRaw<RawListingRow[]>`
        WITH candidates AS (
          SELECT
            ${listingSelectColumns},
            ST_Distance(l."location", ${originPoint})::float8 AS "distance_meters",
            EXTRACT(EPOCH FROM (l."pickup_deadline" - NOW()))::float8 / 60.0 AS "minutes_remaining"
          FROM "food_listings" l
          INNER JOIN "users" r ON r."id" = l."restaurant_id"
          LEFT JOIN "users" c ON c."id" = l."claimed_by_id"
          WHERE l."status" = 'AVAILABLE'::"ListingStatus"
            AND l."pickup_deadline" > NOW()
            AND ST_DWithin(l."location", ${originPoint}, ${radiusMeters})
            ${foodTypeFilter}
        )
        SELECT
          *,
          ROUND((
            0.6 * GREATEST(0, 1 - ("distance_meters" / ${radiusMeters})) +
            0.4 * GREATEST(0, 1 - ("minutes_remaining" / 360.0))
          ) * 100)::float8 AS "match_score"
        FROM candidates
        ORDER BY "match_score" DESC, "pickup_deadline" ASC
        LIMIT ${params.limit}
        OFFSET ${offset}
      `,
      prisma.$queryRaw<Array<{ total: number }>>`
        SELECT COUNT(*)::int AS "total"
        FROM "food_listings" l
        WHERE l."status" = 'AVAILABLE'::"ListingStatus"
          AND l."pickup_deadline" > NOW()
          AND ST_DWithin(l."location", ${originPoint}, ${radiusMeters})
          ${foodTypeFilter}
      `,
    ]);

    return {
      listings: rows.map(mapListingRow),
      total: countRows[0]?.total ?? 0,
    };
  },

  async findByRestaurant(params: {
    restaurantId: string;
    status?: ListingStatus;
    page: number;
    limit: number;
  }): Promise<{ listings: ListingDTO[]; total: number }> {
    const offset = (params.page - 1) * params.limit;
    const statusFilter = params.status
      ? Prisma.sql`AND l."status" = ${params.status}::"ListingStatus"`
      : Prisma.empty;

    const [rows, countRows] = await Promise.all([
      prisma.$queryRaw<RawListingRow[]>`
        SELECT ${listingSelectColumns}
        FROM "food_listings" l
        INNER JOIN "users" r ON r."id" = l."restaurant_id"
        LEFT JOIN "users" c ON c."id" = l."claimed_by_id"
        WHERE l."restaurant_id" = ${params.restaurantId}::uuid
          ${statusFilter}
        ORDER BY l."created_at" DESC
        LIMIT ${params.limit}
        OFFSET ${offset}
      `,
      prisma.$queryRaw<Array<{ total: number }>>`
        SELECT COUNT(*)::int AS "total"
        FROM "food_listings" l
        WHERE l."restaurant_id" = ${params.restaurantId}::uuid
          ${statusFilter}
      `,
    ]);

    return {
      listings: rows.map(mapListingRow),
      total: countRows[0]?.total ?? 0,
    };
  },

  async findByClaimer(params: {
    ngoId: string;
    status?: ListingStatus;
    page: number;
    limit: number;
  }): Promise<{ listings: ListingDTO[]; total: number }> {
    const offset = (params.page - 1) * params.limit;
    const statusFilter = params.status
      ? Prisma.sql`AND l."status" = ${params.status}::"ListingStatus"`
      : Prisma.empty;

    const [rows, countRows] = await Promise.all([
      prisma.$queryRaw<RawListingRow[]>`
        SELECT ${listingSelectColumns}
        FROM "food_listings" l
        INNER JOIN "users" r ON r."id" = l."restaurant_id"
        LEFT JOIN "users" c ON c."id" = l."claimed_by_id"
        WHERE l."claimed_by_id" = ${params.ngoId}::uuid
          ${statusFilter}
        ORDER BY l."claimed_at" DESC NULLS LAST, l."created_at" DESC
        LIMIT ${params.limit}
        OFFSET ${offset}
      `,
      prisma.$queryRaw<Array<{ total: number }>>`
        SELECT COUNT(*)::int AS "total"
        FROM "food_listings" l
        WHERE l."claimed_by_id" = ${params.ngoId}::uuid
          ${statusFilter}
      `,
    ]);

    return {
      listings: rows.map(mapListingRow),
      total: countRows[0]?.total ?? 0,
    };
  },

  /**
   * Race-condition-free claim using a single atomic conditional UPDATE inside a
   * PostgreSQL transaction. Row-level locking ensures only one concurrent NGO wins.
   */
  async claimAtomically(listingId: string, ngoId: string): Promise<ClaimResult> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.$queryRaw<Array<{ id: string }>>`
        UPDATE "food_listings"
        SET
          "status" = 'CLAIMED'::"ListingStatus",
          "claimed_by_id" = ${ngoId}::uuid,
          "claimed_at" = NOW(),
          "updated_at" = NOW()
        WHERE "id" = ${listingId}::uuid
          AND "status" = 'AVAILABLE'::"ListingStatus"
          AND "pickup_deadline" > NOW()
        RETURNING "id"
      `;

      if (updated.length > 0) {
        const rows = await tx.$queryRaw<RawListingRow[]>`
          SELECT ${listingSelectColumns}
          FROM "food_listings" l
          INNER JOIN "users" r ON r."id" = l."restaurant_id"
          LEFT JOIN "users" c ON c."id" = l."claimed_by_id"
          WHERE l."id" = ${listingId}::uuid
          LIMIT 1
        `;
        return { outcome: 'CLAIMED', listing: mapListingRow(rows[0]) };
      }

      const existing = await tx.foodListing.findUnique({
        where: { id: listingId },
        select: { status: true, pickupDeadline: true },
      });

      if (!existing) return { outcome: 'NOT_FOUND' };
      if (existing.status === 'EXPIRED' || existing.pickupDeadline.getTime() <= Date.now()) {
        return { outcome: 'EXPIRED' };
      }
      return { outcome: 'ALREADY_CLAIMED' };
    });
  },

  async markPickedUpAtomically(listingId: string, ngoId: string): Promise<PickupResult> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.$queryRaw<Array<{ id: string }>>`
        UPDATE "food_listings"
        SET
          "status" = 'PICKED_UP'::"ListingStatus",
          "picked_up_at" = NOW(),
          "updated_at" = NOW()
        WHERE "id" = ${listingId}::uuid
          AND "status" = 'CLAIMED'::"ListingStatus"
          AND "claimed_by_id" = ${ngoId}::uuid
          AND "pickup_deadline" > NOW()
        RETURNING "id"
      `;

      if (updated.length > 0) {
        const rows = await tx.$queryRaw<RawListingRow[]>`
          SELECT ${listingSelectColumns}
          FROM "food_listings" l
          INNER JOIN "users" r ON r."id" = l."restaurant_id"
          LEFT JOIN "users" c ON c."id" = l."claimed_by_id"
          WHERE l."id" = ${listingId}::uuid
          LIMIT 1
        `;
        return { outcome: 'PICKED_UP', listing: mapListingRow(rows[0]) };
      }

      const existing = await tx.foodListing.findUnique({
        where: { id: listingId },
        select: { status: true, claimedById: true, pickupDeadline: true },
      });

      if (!existing) return { outcome: 'NOT_FOUND' };
      if (existing.status === 'EXPIRED' || existing.pickupDeadline.getTime() <= Date.now()) {
        return { outcome: 'EXPIRED' };
      }
      if (existing.status === 'CLAIMED' && existing.claimedById !== ngoId) {
        return { outcome: 'NOT_CLAIMER' };
      }
      return { outcome: 'INVALID_STATUS', status: existing.status };
    });
  },

  async deleteIfAvailable(listingId: string, restaurantId: string): Promise<{
    outcome: 'DELETED' | 'NOT_FOUND' | 'FORBIDDEN' | 'NOT_AVAILABLE';
    photoUrl?: string | null;
  }> {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.foodListing.findUnique({
        where: { id: listingId },
        select: { restaurantId: true, status: true, photoUrl: true },
      });
      if (!existing) return { outcome: 'NOT_FOUND' };
      if (existing.restaurantId !== restaurantId) return { outcome: 'FORBIDDEN' };

      const deleted = await tx.foodListing.deleteMany({
        where: {
          id: listingId,
          restaurantId,
          status: 'AVAILABLE',
        },
      });

      if (deleted.count === 0) return { outcome: 'NOT_AVAILABLE' };
      return { outcome: 'DELETED', photoUrl: existing.photoUrl };
    });
  },

  async expireOverdueListings(): Promise<ExpiredListingEvent[]> {
    const rows = await prisma.$queryRaw<
      Array<{
        id: string;
        title: string;
        restaurant_id: string;
        claimed_by_id: string | null;
      }>
    >`
      UPDATE "food_listings"
      SET
        "status" = 'EXPIRED'::"ListingStatus",
        "expired_at" = NOW(),
        "updated_at" = NOW()
      WHERE "status" IN ('AVAILABLE'::"ListingStatus", 'CLAIMED'::"ListingStatus")
        AND "pickup_deadline" <= NOW()
      RETURNING "id", "title", "restaurant_id", "claimed_by_id"
    `;

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      restaurantId: row.restaurant_id,
      claimedById: row.claimed_by_id,
    }));
  },
};
