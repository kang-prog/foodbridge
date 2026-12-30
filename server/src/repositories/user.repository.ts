import { randomUUID } from 'node:crypto';
import type { UserRole, VerificationStatus } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';
import type { SafeUserDTO } from '../types';

interface RawUserRow {
  id: string;
  email: string;
  password_hash?: string;
  role: UserRole;
  organization_name: string;
  contact_name: string;
  phone: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  notification_radius_km: number;
  verification_status: VerificationStatus;
  verified_at: Date | null;
  created_at: Date;
}

function mapUserRow(row: RawUserRow): SafeUserDTO {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    organizationName: row.organization_name,
    contactName: row.contact_name,
    phone: row.phone,
    address: row.address,
    latitude: row.latitude !== null ? Number(row.latitude) : null,
    longitude: row.longitude !== null ? Number(row.longitude) : null,
    notificationRadiusKm: Number(row.notification_radius_km),
    verificationStatus: row.verification_status,
    verifiedAt: row.verified_at ? row.verified_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
  };
}

export interface CreateUserInput {
  email: string;
  passwordHash: string;
  role: 'RESTAURANT' | 'NGO';
  organizationName: string;
  contactName: string;
  phone?: string;
  address: string;
  latitude: number;
  longitude: number;
  notificationRadiusKm: number;
}

export interface UpdateUserInput {
  organizationName?: string;
  contactName?: string;
  phone?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  notificationRadiusKm?: number;
}

export const userRepository = {
  async findByEmailWithPassword(
    email: string
  ): Promise<{ user: SafeUserDTO; passwordHash: string } | null> {
    const rows = await prisma.$queryRaw<RawUserRow[]>`
      SELECT
        "id", "email", "password_hash", "role", "organization_name", "contact_name",
        "phone", "address",
        ST_Y("location"::geometry)::float8 AS "latitude",
        ST_X("location"::geometry)::float8 AS "longitude",
        "notification_radius_km", "verification_status", "verified_at", "created_at"
      FROM "users"
      WHERE "email" = ${email}
      LIMIT 1
    `;
    const row = rows[0];
    if (!row || !row.password_hash) return null;
    return { user: mapUserRow(row), passwordHash: row.password_hash };
  },

  async findSafeById(id: string): Promise<SafeUserDTO | null> {
    const rows = await prisma.$queryRaw<RawUserRow[]>`
      SELECT
        "id", "email", "role", "organization_name", "contact_name",
        "phone", "address",
        ST_Y("location"::geometry)::float8 AS "latitude",
        ST_X("location"::geometry)::float8 AS "longitude",
        "notification_radius_km", "verification_status", "verified_at", "created_at"
      FROM "users"
      WHERE "id" = ${id}::uuid
      LIMIT 1
    `;
    return rows[0] ? mapUserRow(rows[0]) : null;
  },

  async createWithLocation(input: CreateUserInput): Promise<SafeUserDTO> {
    const id = randomUUID();
    const rows = await prisma.$queryRaw<RawUserRow[]>`
      INSERT INTO "users" (
        "id", "email", "password_hash", "role", "organization_name", "contact_name",
        "phone", "address", "location", "notification_radius_km",
        "verification_status", "created_at", "updated_at"
      )
      VALUES (
        ${id}::uuid,
        ${input.email},
        ${input.passwordHash},
        ${input.role}::"UserRole",
        ${input.organizationName},
        ${input.contactName},
        ${input.phone ?? null},
        ${input.address},
        ST_SetSRID(ST_MakePoint(${input.longitude}, ${input.latitude}), 4326)::geography,
        ${input.notificationRadiusKm},
        'PENDING'::"VerificationStatus",
        NOW(),
        NOW()
      )
      RETURNING
        "id", "email", "role", "organization_name", "contact_name",
        "phone", "address",
        ST_Y("location"::geometry)::float8 AS "latitude",
        ST_X("location"::geometry)::float8 AS "longitude",
        "notification_radius_km", "verification_status", "verified_at", "created_at"
    `;
    return mapUserRow(rows[0]);
  },

  async updateProfile(id: string, input: UpdateUserInput): Promise<SafeUserDTO | null> {
    const setParts: Prisma.Sql[] = [Prisma.sql`"updated_at" = NOW()`];

    if (input.organizationName !== undefined) {
      setParts.push(Prisma.sql`"organization_name" = ${input.organizationName}`);
    }
    if (input.contactName !== undefined) {
      setParts.push(Prisma.sql`"contact_name" = ${input.contactName}`);
    }
    if (input.phone !== undefined) {
      setParts.push(Prisma.sql`"phone" = ${input.phone}`);
    }
    if (input.address !== undefined) {
      setParts.push(Prisma.sql`"address" = ${input.address}`);
    }
    if (input.notificationRadiusKm !== undefined) {
      setParts.push(Prisma.sql`"notification_radius_km" = ${input.notificationRadiusKm}`);
    }
    if (input.latitude !== undefined && input.longitude !== undefined) {
      setParts.push(
        Prisma.sql`"location" = ST_SetSRID(ST_MakePoint(${input.longitude}, ${input.latitude}), 4326)::geography`
      );
    }

    const rows = await prisma.$queryRaw<RawUserRow[]>`
      UPDATE "users"
      SET ${Prisma.join(setParts, ', ')}
      WHERE "id" = ${id}::uuid
      RETURNING
        "id", "email", "role", "organization_name", "contact_name",
        "phone", "address",
        ST_Y("location"::geometry)::float8 AS "latitude",
        ST_X("location"::geometry)::float8 AS "longitude",
        "notification_radius_km", "verification_status", "verified_at", "created_at"
    `;
    return rows[0] ? mapUserRow(rows[0]) : null;
  },

  async findNearbyVerifiedNgos(
    latitude: number,
    longitude: number
  ): Promise<Array<{ id: string; distanceKm: number }>> {
    const rows = await prisma.$queryRaw<Array<{ id: string; distance_meters: number }>>`
      SELECT
        "id",
        ST_Distance(
          "location",
          ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography
        )::float8 AS "distance_meters"
      FROM "users"
      WHERE "role" = 'NGO'::"UserRole"
        AND "verification_status" = 'VERIFIED'::"VerificationStatus"
        AND "location" IS NOT NULL
        AND ST_DWithin(
          "location",
          ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography,
          "notification_radius_km" * 1000
        )
    `;
    return rows.map((row) => ({
      id: row.id,
      distanceKm: Math.round((Number(row.distance_meters) / 1000) * 100) / 100,
    }));
  },

  async listForAdmin(params: {
    role?: UserRole;
    verificationStatus?: VerificationStatus;
    search?: string;
    page: number;
    limit: number;
  }): Promise<{ users: SafeUserDTO[]; total: number }> {
    const conditions: Prisma.Sql[] = [];
    if (params.role) {
      conditions.push(Prisma.sql`"role" = ${params.role}::"UserRole"`);
    }
    if (params.verificationStatus) {
      conditions.push(
        Prisma.sql`"verification_status" = ${params.verificationStatus}::"VerificationStatus"`
      );
    }
    if (params.search) {
      const pattern = `%${params.search}%`;
      conditions.push(
        Prisma.sql`("organization_name" ILIKE ${pattern} OR "contact_name" ILIKE ${pattern} OR "email" ILIKE ${pattern})`
      );
    }

    const whereClause =
      conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;
    const offset = (params.page - 1) * params.limit;

    const [rows, countRows] = await Promise.all([
      prisma.$queryRaw<RawUserRow[]>`
        SELECT
          "id", "email", "role", "organization_name", "contact_name",
          "phone", "address",
          ST_Y("location"::geometry)::float8 AS "latitude",
          ST_X("location"::geometry)::float8 AS "longitude",
          "notification_radius_km", "verification_status", "verified_at", "created_at"
        FROM "users"
        ${whereClause}
        ORDER BY
          CASE "verification_status" WHEN 'PENDING' THEN 0 WHEN 'VERIFIED' THEN 1 ELSE 2 END,
          "created_at" DESC
        LIMIT ${params.limit}
        OFFSET ${offset}
      `,
      prisma.$queryRaw<Array<{ total: number }>>`
        SELECT COUNT(*)::int AS "total"
        FROM "users"
        ${whereClause}
      `,
    ]);

    return {
      users: rows.map(mapUserRow),
      total: countRows[0]?.total ?? 0,
    };
  },

  async setVerificationStatus(
    userId: string,
    adminId: string,
    status: 'VERIFIED' | 'REJECTED'
  ): Promise<SafeUserDTO | null> {
    const rows = await prisma.$queryRaw<RawUserRow[]>`
      UPDATE "users"
      SET
        "verification_status" = ${status}::"VerificationStatus",
        "verified_by_id" = ${adminId}::uuid,
        "verified_at" = NOW(),
        "updated_at" = NOW()
      WHERE "id" = ${userId}::uuid
        AND "role" <> 'ADMIN'::"UserRole"
      RETURNING
        "id", "email", "role", "organization_name", "contact_name",
        "phone", "address",
        ST_Y("location"::geometry)::float8 AS "latitude",
        ST_X("location"::geometry)::float8 AS "longitude",
        "notification_radius_km", "verification_status", "verified_at", "created_at"
    `;
    return rows[0] ? mapUserRow(rows[0]) : null;
  },
};
