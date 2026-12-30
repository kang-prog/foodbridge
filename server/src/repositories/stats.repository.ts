import { prisma } from '../config/db';

export const statsRepository = {
  async getPublicImpact() {
    const [pickedUpAgg, restaurantsCount, ngosCount, activeCount] = await Promise.all([
      prisma.foodListing.aggregate({
        where: { status: 'PICKED_UP' },
        _sum: { estimatedMeals: true, quantityKg: true },
        _count: { id: true },
      }),
      prisma.user.count({
        where: { role: 'RESTAURANT', verificationStatus: 'VERIFIED' },
      }),
      prisma.user.count({
        where: { role: 'NGO', verificationStatus: 'VERIFIED' },
      }),
      prisma.foodListing.count({
        where: { status: 'AVAILABLE', pickupDeadline: { gt: new Date() } },
      }),
    ]);

    return {
      mealsRescued: pickedUpAgg._sum.estimatedMeals ?? 0,
      foodSavedKg: Math.round((pickedUpAgg._sum.quantityKg ?? 0) * 10) / 10,
      completedPickups: pickedUpAgg._count.id,
      verifiedRestaurants: restaurantsCount,
      verifiedNgos: ngosCount,
      activeListings: activeCount,
    };
  },

  async getAdminStats() {
    const [publicImpact, statusGroups, pendingUsers, dailyTrend, topRestaurants, topNgos] =
      await Promise.all([
        this.getPublicImpact(),
        prisma.foodListing.groupBy({
          by: ['status'],
          _count: { id: true },
        }),
        prisma.user.count({
          where: { verificationStatus: 'PENDING' },
        }),
        prisma.$queryRaw<
          Array<{ day: string; meals: number; kg: number; pickups: number }>
        >`
          SELECT
            TO_CHAR(DATE_TRUNC('day', "picked_up_at"), 'YYYY-MM-DD') AS "day",
            COALESCE(SUM("estimated_meals"), 0)::int AS "meals",
            ROUND(COALESCE(SUM("quantity_kg"), 0)::numeric, 1)::float8 AS "kg",
            COUNT(*)::int AS "pickups"
          FROM "food_listings"
          WHERE "status" = 'PICKED_UP'::"ListingStatus"
            AND "picked_up_at" >= NOW() - INTERVAL '14 days'
          GROUP BY DATE_TRUNC('day', "picked_up_at")
          ORDER BY "day" ASC
        `,
        prisma.$queryRaw<
          Array<{ id: string; organization_name: string; meals: number; kg: number; pickups: number }>
        >`
          SELECT
            u."id",
            u."organization_name",
            COALESCE(SUM(l."estimated_meals"), 0)::int AS "meals",
            ROUND(COALESCE(SUM(l."quantity_kg"), 0)::numeric, 1)::float8 AS "kg",
            COUNT(l."id")::int AS "pickups"
          FROM "users" u
          INNER JOIN "food_listings" l ON l."restaurant_id" = u."id"
          WHERE l."status" = 'PICKED_UP'::"ListingStatus"
          GROUP BY u."id", u."organization_name"
          ORDER BY "meals" DESC
          LIMIT 5
        `,
        prisma.$queryRaw<
          Array<{ id: string; organization_name: string; meals: number; kg: number; pickups: number }>
        >`
          SELECT
            u."id",
            u."organization_name",
            COALESCE(SUM(l."estimated_meals"), 0)::int AS "meals",
            ROUND(COALESCE(SUM(l."quantity_kg"), 0)::numeric, 1)::float8 AS "kg",
            COUNT(l."id")::int AS "pickups"
          FROM "users" u
          INNER JOIN "food_listings" l ON l."claimed_by_id" = u."id"
          WHERE l."status" = 'PICKED_UP'::"ListingStatus"
          GROUP BY u."id", u."organization_name"
          ORDER BY "meals" DESC
          LIMIT 5
        `,
      ]);

    const byStatus: Record<string, number> = {
      AVAILABLE: 0,
      CLAIMED: 0,
      PICKED_UP: 0,
      EXPIRED: 0,
    };
    let totalListings = 0;
    for (const group of statusGroups) {
      byStatus[group.status] = group._count.id;
      totalListings += group._count.id;
    }

    const decidedListings = byStatus.PICKED_UP + byStatus.EXPIRED;
    const rescueRatePercent =
      decidedListings > 0 ? Math.round((byStatus.PICKED_UP / decidedListings) * 100) : 0;
    const expiryRatePercent =
      totalListings > 0 ? Math.round((byStatus.EXPIRED / totalListings) * 100) : 0;

    return {
      ...publicImpact,
      pendingVerifications: pendingUsers,
      totalListings,
      byStatus,
      rescueRatePercent,
      expiryRatePercent,
      // Rough EPA/WRAP industry heuristic: ~2.5 kg CO2e prevented per kg of rescued food
      co2AvoidedKg: Math.round(publicImpact.foodSavedKg * 2.5 * 10) / 10,
      dailyTrend,
      topRestaurants: topRestaurants.map((r) => ({
        id: r.id,
        organizationName: r.organization_name,
        meals: r.meals,
        kg: r.kg,
        pickups: r.pickups,
      })),
      topNgos: topNgos.map((n) => ({
        id: n.id,
        organizationName: n.organization_name,
        meals: n.meals,
        kg: n.kg,
        pickups: n.pickups,
      })),
    };
  },
};
