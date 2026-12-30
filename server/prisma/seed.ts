import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { PrismaClient, FoodType, ListingStatus, NotificationType, UserRole, VerificationStatus } from '@prisma/client';

const prisma = new PrismaClient();

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'FoodBridge123!';

interface SeedUserInput {
  email: string;
  role: UserRole;
  organizationName: string;
  contactName: string;
  phone: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  notificationRadiusKm: number;
  verificationStatus: VerificationStatus;
  verifiedById?: string | null;
}

async function upsertSeedUser(input: SeedUserInput, passwordHash: string): Promise<string> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existing) {
    return existing.id;
  }

  const id = randomUUID();
  const verifiedAt = input.verificationStatus === 'VERIFIED' ? new Date() : null;

  if (input.latitude !== null && input.longitude !== null) {
    await prisma.$executeRaw`
      INSERT INTO "users" (
        "id", "email", "password_hash", "role", "organization_name", "contact_name",
        "phone", "address", "location", "notification_radius_km",
        "verification_status", "verified_by_id", "verified_at", "created_at", "updated_at"
      )
      VALUES (
        ${id}::uuid,
        ${input.email},
        ${passwordHash},
        ${input.role}::"UserRole",
        ${input.organizationName},
        ${input.contactName},
        ${input.phone},
        ${input.address},
        ST_SetSRID(ST_MakePoint(${input.longitude}, ${input.latitude}), 4326)::geography,
        ${input.notificationRadiusKm},
        ${input.verificationStatus}::"VerificationStatus",
        ${input.verifiedById ?? null}::uuid,
        ${verifiedAt},
        NOW(),
        NOW()
      )
    `;
  } else {
    await prisma.$executeRaw`
      INSERT INTO "users" (
        "id", "email", "password_hash", "role", "organization_name", "contact_name",
        "phone", "address", "location", "notification_radius_km",
        "verification_status", "verified_by_id", "verified_at", "created_at", "updated_at"
      )
      VALUES (
        ${id}::uuid,
        ${input.email},
        ${passwordHash},
        ${input.role}::"UserRole",
        ${input.organizationName},
        ${input.contactName},
        ${input.phone},
        ${input.address},
        NULL,
        ${input.notificationRadiusKm},
        ${input.verificationStatus}::"VerificationStatus",
        ${input.verifiedById ?? null}::uuid,
        ${verifiedAt},
        NOW(),
        NOW()
      )
    `;
  }

  return id;
}

interface SeedListingInput {
  restaurantId: string;
  claimedById?: string | null;
  title: string;
  description: string;
  foodType: FoodType;
  quantityKg: number;
  estimatedMeals: number;
  pickupAddress: string;
  latitude: number;
  longitude: number;
  deadlineOffsetHours: number;
  status: ListingStatus;
  createdOffsetHours?: number;
}

async function insertSeedListing(input: SeedListingInput): Promise<string> {
  const id = randomUUID();
  const now = Date.now();
  const createdAt = new Date(now + (input.createdOffsetHours ?? -1) * 3600_000);
  const pickupDeadline = new Date(now + input.deadlineOffsetHours * 3600_000);
  const claimedAt =
    input.status === 'CLAIMED' || input.status === 'PICKED_UP'
      ? new Date(createdAt.getTime() + 15 * 60_000)
      : null;
  const pickedUpAt =
    input.status === 'PICKED_UP'
      ? new Date(createdAt.getTime() + 50 * 60_000)
      : null;
  const expiredAt =
    input.status === 'EXPIRED'
      ? new Date(pickupDeadline.getTime() + 60_000)
      : null;

  await prisma.$executeRaw`
    INSERT INTO "food_listings" (
      "id", "restaurant_id", "claimed_by_id", "title", "description", "food_type",
      "quantity_kg", "estimated_meals", "photo_url", "pickup_address", "location",
      "pickup_deadline", "status", "claimed_at", "picked_up_at", "expired_at",
      "created_at", "updated_at"
    )
    VALUES (
      ${id}::uuid,
      ${input.restaurantId}::uuid,
      ${input.claimedById ?? null}::uuid,
      ${input.title},
      ${input.description},
      ${input.foodType}::"FoodType",
      ${input.quantityKg},
      ${input.estimatedMeals},
      NULL,
      ${input.pickupAddress},
      ST_SetSRID(ST_MakePoint(${input.longitude}, ${input.latitude}), 4326)::geography,
      ${pickupDeadline},
      ${input.status}::"ListingStatus",
      ${claimedAt},
      ${pickedUpAt},
      ${expiredAt},
      ${createdAt},
      NOW()
    )
  `;

  return id;
}

async function main() {
  console.log('Seeding FoodBridge database...');
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  // 1. Admin
  const adminId = await upsertSeedUser(
    {
      email: 'admin@foodbridge.org',
      role: 'ADMIN',
      organizationName: 'FoodBridge Operations',
      contactName: 'Ananya Rao',
      phone: '+91-80-5550-0100',
      address: 'MG Road, Bengaluru',
      latitude: null,
      longitude: null,
      notificationRadiusKm: 10,
      verificationStatus: 'VERIFIED',
    },
    passwordHash
  );

  // 2. Restaurants (Bengaluru neighborhoods for realistic map pins)
  const spiceGardenId = await upsertSeedUser(
    {
      email: 'spicegarden@demo.foodbridge.org',
      role: 'RESTAURANT',
      organizationName: 'Spice Garden Kitchen',
      contactName: 'Rohan Mehta',
      phone: '+91-98450-11223',
      address: '100 Feet Road, Indiranagar, Bengaluru',
      latitude: 12.9719,
      longitude: 77.6412,
      notificationRadiusKm: 10,
      verificationStatus: 'VERIFIED',
      verifiedById: adminId,
    },
    passwordHash
  );

  const crumbBakeryId = await upsertSeedUser(
    {
      email: 'crumb@demo.foodbridge.org',
      role: 'RESTAURANT',
      organizationName: 'Morning Crumb Bakery',
      contactName: 'Priya Nair',
      phone: '+91-98450-33445',
      address: '5th Block, Koramangala, Bengaluru',
      latitude: 12.9352,
      longitude: 77.6245,
      notificationRadiusKm: 10,
      verificationStatus: 'VERIFIED',
      verifiedById: adminId,
    },
    passwordHash
  );

  const greenBowlId = await upsertSeedUser(
    {
      email: 'greenbowl@demo.foodbridge.org',
      role: 'RESTAURANT',
      organizationName: 'GreenBowl Bistro',
      contactName: 'Vikram Singh',
      phone: '+91-98450-55667',
      address: 'Church Street, Ashok Nagar, Bengaluru',
      latitude: 12.9756,
      longitude: 77.6066,
      notificationRadiusKm: 10,
      verificationStatus: 'VERIFIED',
      verifiedById: adminId,
    },
    passwordHash
  );

  // Pending restaurant for Admin verification queue demo
  await upsertSeedUser(
    {
      email: 'harborcafe@demo.foodbridge.org',
      role: 'RESTAURANT',
      organizationName: 'Harbor Street Cafe',
      contactName: 'Meera Joshi',
      phone: '+91-98450-77889',
      address: '4th Block, Jayanagar, Bengaluru',
      latitude: 12.925,
      longitude: 77.5938,
      notificationRadiusKm: 10,
      verificationStatus: 'PENDING',
    },
    passwordHash
  );

  // 3. NGOs
  const hopeShelterId = await upsertSeedUser(
    {
      email: 'hope@demo.foodbridge.org',
      role: 'NGO',
      organizationName: 'Hope Community Shelter',
      contactName: 'Kavita Iyer',
      phone: '+91-99001-22334',
      address: 'Ulsoor Lake Road, Halasuru, Bengaluru',
      latitude: 12.9817,
      longitude: 77.6285,
      notificationRadiusKm: 12,
      verificationStatus: 'VERIFIED',
      verifiedById: adminId,
    },
    passwordHash
  );

  const sevaKitchenId = await upsertSeedUser(
    {
      email: 'seva@demo.foodbridge.org',
      role: 'NGO',
      organizationName: 'Seva Annapurna Trust',
      contactName: 'Arjun Deshmukh',
      phone: '+91-99001-44556',
      address: 'HSR Layout Sector 2, Bengaluru',
      latitude: 12.9121,
      longitude: 77.6446,
      notificationRadiusKm: 15,
      verificationStatus: 'VERIFIED',
      verifiedById: adminId,
    },
    passwordHash
  );

  // Pending NGO for Admin verification queue demo
  await upsertSeedUser(
    {
      email: 'brightmeals@demo.foodbridge.org',
      role: 'NGO',
      organizationName: 'Bright Meals Foundation',
      contactName: 'Siddharth Kulkarni',
      phone: '+91-99001-66778',
      address: 'Malleshwaram 8th Cross, Bengaluru',
      latitude: 13.0031,
      longitude: 77.5643,
      notificationRadiusKm: 8,
      verificationStatus: 'PENDING',
    },
    passwordHash
  );

  // Seed listings only if table is currently empty (idempotent re-runs)
  const existingListings = await prisma.foodListing.count();
  if (existingListings === 0) {
    // Active AVAILABLE listings (varied distances & urgencies for match scoring)
    const urgentId = await insertSeedListing({
      restaurantId: spiceGardenId,
      title: 'Fresh Veg Biryani & Raita Trays',
      description: 'Sealed catering trays from a corporate lunch buffet. Vegetarian, kept hot at 65°C.',
      foodType: 'COOKED_MEALS',
      quantityKg: 14,
      estimatedMeals: 45,
      pickupAddress: '100 Feet Road, Indiranagar, Bengaluru',
      latitude: 12.9719,
      longitude: 77.6412,
      deadlineOffsetHours: 1.5,
      status: 'AVAILABLE',
      createdOffsetHours: -0.5,
    });

    await insertSeedListing({
      restaurantId: crumbBakeryId,
      title: 'Assorted Sourdough Loaves & Buns',
      description: 'Baked this morning and unsold at afternoon close. Packed cleanly in kraft crates.',
      foodType: 'BAKERY',
      quantityKg: 8.5,
      estimatedMeals: 30,
      pickupAddress: '5th Block, Koramangala, Bengaluru',
      latitude: 12.9352,
      longitude: 77.6245,
      deadlineOffsetHours: 3.5,
      status: 'AVAILABLE',
      createdOffsetHours: -1,
    });

    await insertSeedListing({
      restaurantId: greenBowlId,
      title: 'Organic Salad Greens & Cut Fruit',
      description: 'Chilled produce bowls prepped for today. Please bring insulated transport bags.',
      foodType: 'PRODUCE',
      quantityKg: 11,
      estimatedMeals: 28,
      pickupAddress: 'Church Street, Ashok Nagar, Bengaluru',
      latitude: 12.9756,
      longitude: 77.6066,
      deadlineOffsetHours: 2.25,
      status: 'AVAILABLE',
      createdOffsetHours: -0.8,
    });

    await insertSeedListing({
      restaurantId: spiceGardenId,
      title: 'Packaged Dal & Rice Meal Boxes',
      description: 'Individual compostable boxes with cutlery, ready for evening distribution.',
      foodType: 'PACKAGED',
      quantityKg: 18,
      estimatedMeals: 60,
      pickupAddress: '12th Main, Indiranagar, Bengaluru',
      latitude: 12.9698,
      longitude: 77.6389,
      deadlineOffsetHours: 5,
      status: 'AVAILABLE',
      createdOffsetHours: -0.3,
    });

    await insertSeedListing({
      restaurantId: greenBowlId,
      title: 'Fresh Yogurt Cups & Cold-Pressed Juice',
      description: 'Sealed dairy and juice packs within same-day chilled shelf window.',
      foodType: 'DAIRY',
      quantityKg: 6.5,
      estimatedMeals: 22,
      pickupAddress: 'St. Marks Road, Bengaluru',
      latitude: 12.9728,
      longitude: 77.6012,
      deadlineOffsetHours: 0.9,
      status: 'AVAILABLE',
      createdOffsetHours: -1.5,
    });

    // CLAIMED listing (ready for NGO pickup demo)
    await insertSeedListing({
      restaurantId: crumbBakeryId,
      claimedById: hopeShelterId,
      title: 'Whole Wheat Sandwiches & Muffins',
      description: 'Individually wrapped breakfast boxes reserved for pickup.',
      foodType: 'BAKERY',
      quantityKg: 7.5,
      estimatedMeals: 25,
      pickupAddress: '5th Block, Koramangala, Bengaluru',
      latitude: 12.9352,
      longitude: 77.6245,
      deadlineOffsetHours: 2,
      status: 'CLAIMED',
      createdOffsetHours: -2,
    });

    // Historical PICKED_UP listings for rich impact counters & charts
    const completedSpecs: Array<{
      restaurantId: string;
      claimedById: string;
      title: string;
      foodType: FoodType;
      kg: number;
      meals: number;
      daysAgo: number;
      lat: number;
      lng: number;
      addr: string;
    }> = [
      {
        restaurantId: spiceGardenId,
        claimedById: hopeShelterId,
        title: 'Buffet Paneer Curry & Pulao',
        foodType: 'COOKED_MEALS',
        kg: 22,
        meals: 70,
        daysAgo: 1,
        lat: 12.9719,
        lng: 77.6412,
        addr: '100 Feet Road, Indiranagar, Bengaluru',
      },
      {
        restaurantId: crumbBakeryId,
        claimedById: sevaKitchenId,
        title: 'Evening Pastry & Bread Batch',
        foodType: 'BAKERY',
        kg: 12,
        meals: 40,
        daysAgo: 2,
        lat: 12.9352,
        lng: 77.6245,
        addr: '5th Block, Koramangala, Bengaluru',
      },
      {
        restaurantId: greenBowlId,
        claimedById: hopeShelterId,
        title: 'Mixed Seasonal Vegetables Crate',
        foodType: 'PRODUCE',
        kg: 19.5,
        meals: 52,
        daysAgo: 3,
        lat: 12.9756,
        lng: 77.6066,
        addr: 'Church Street, Ashok Nagar, Bengaluru',
      },
      {
        restaurantId: spiceGardenId,
        claimedById: sevaKitchenId,
        title: 'Corporate Lunch Thali Surplus',
        foodType: 'COOKED_MEALS',
        kg: 26,
        meals: 85,
        daysAgo: 4,
        lat: 12.9719,
        lng: 77.6412,
        addr: '100 Feet Road, Indiranagar, Bengaluru',
      },
      {
        restaurantId: greenBowlId,
        claimedById: sevaKitchenId,
        title: 'Bottled Smoothies & Oat Bowls',
        foodType: 'BEVERAGES',
        kg: 9.5,
        meals: 32,
        daysAgo: 5,
        lat: 12.9756,
        lng: 77.6066,
        addr: 'Church Street, Ashok Nagar, Bengaluru',
      },
      {
        restaurantId: crumbBakeryId,
        claimedById: hopeShelterId,
        title: 'Focaccia & Dinner Rolls',
        foodType: 'BAKERY',
        kg: 14.5,
        meals: 48,
        daysAgo: 6,
        lat: 12.9352,
        lng: 77.6245,
        addr: '5th Block, Koramangala, Bengaluru',
      },
    ];

    for (const item of completedSpecs) {
      await insertSeedListing({
        restaurantId: item.restaurantId,
        claimedById: item.claimedById,
        title: item.title,
        description: 'Completed rescue pickup.',
        foodType: item.foodType,
        quantityKg: item.kg,
        estimatedMeals: item.meals,
        pickupAddress: item.addr,
        latitude: item.lat,
        longitude: item.lng,
        deadlineOffsetHours: -(item.daysAgo * 24 - 3),
        createdOffsetHours: -(item.daysAgo * 24),
        status: 'PICKED_UP',
      });
    }

    // One historical EXPIRED listing for analytics realism
    await insertSeedListing({
      restaurantId: greenBowlId,
      title: 'Afternoon Soup Kettles',
      description: 'Window passed before pickup could be arranged.',
      foodType: 'COOKED_MEALS',
      quantityKg: 5,
      estimatedMeals: 15,
      pickupAddress: 'Church Street, Ashok Nagar, Bengaluru',
      latitude: 12.9756,
      longitude: 77.6066,
      deadlineOffsetHours: -20,
      createdOffsetHours: -24,
      status: 'EXPIRED',
    });

    // Seed initial notifications
    await prisma.notification.createMany({
      data: [
        {
          userId: hopeShelterId,
          listingId: urgentId,
          type: NotificationType.LISTING_NEARBY,
          title: 'Urgent surplus nearby',
          message: 'Spice Garden Kitchen posted Fresh Veg Biryani & Raita Trays (~1.7 km away).',
          isRead: false,
        },
        {
          userId: sevaKitchenId,
          listingId: urgentId,
          type: NotificationType.LISTING_NEARBY,
          title: 'New surplus food nearby',
          message: 'Spice Garden Kitchen posted 45 estimated meals within your pickup radius.',
          isRead: false,
        },
      ],
    });
  }

  console.log('Seed complete!');
  console.log(`Demo account password: ${DEMO_PASSWORD}`);
  console.log('Accounts:');
  console.log('  ADMIN:      admin@foodbridge.org');
  console.log('  RESTAURANT: spicegarden@demo.foodbridge.org (VERIFIED)');
  console.log('  RESTAURANT: crumb@demo.foodbridge.org (VERIFIED)');
  console.log('  RESTAURANT: greenbowl@demo.foodbridge.org (VERIFIED)');
  console.log('  RESTAURANT: harborcafe@demo.foodbridge.org (PENDING)');
  console.log('  NGO:        hope@demo.foodbridge.org (VERIFIED)');
  console.log('  NGO:        seva@demo.foodbridge.org (VERIFIED)');
  console.log('  NGO:        brightmeals@demo.foodbridge.org (PENDING)');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
