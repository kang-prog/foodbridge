-- Enable PostGIS for ellipsoidal distance queries and GiST spatial indexes
CREATE EXTENSION IF NOT EXISTS postgis;

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('RESTAURANT', 'NGO', 'ADMIN');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "FoodType" AS ENUM ('COOKED_MEALS', 'PRODUCE', 'BAKERY', 'DAIRY', 'PACKAGED', 'BEVERAGES', 'OTHER');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('AVAILABLE', 'CLAIMED', 'PICKED_UP', 'EXPIRED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('LISTING_NEARBY', 'LISTING_CLAIMED', 'LISTING_PICKED_UP', 'LISTING_EXPIRED', 'ACCOUNT_STATUS');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "organization_name" TEXT NOT NULL,
    "contact_name" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "location" geography(Point, 4326),
    "notification_radius_km" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verified_by_id" UUID,
    "verified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "chk_users_radius_range" CHECK ("notification_radius_km" > 0 AND "notification_radius_km" <= 50),
    CONSTRAINT "chk_users_org_location_required" CHECK ("role" = 'ADMIN' OR "location" IS NOT NULL)
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "food_listings" (
    "id" UUID NOT NULL,
    "restaurant_id" UUID NOT NULL,
    "claimed_by_id" UUID,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "food_type" "FoodType" NOT NULL,
    "quantity_kg" DOUBLE PRECISION NOT NULL,
    "estimated_meals" INTEGER NOT NULL,
    "photo_url" TEXT,
    "pickup_address" TEXT NOT NULL,
    "location" geography(Point, 4326) NOT NULL,
    "pickup_deadline" TIMESTAMP(3) NOT NULL,
    "status" "ListingStatus" NOT NULL DEFAULT 'AVAILABLE',
    "claimed_at" TIMESTAMP(3),
    "picked_up_at" TIMESTAMP(3),
    "expired_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "food_listings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "chk_food_listings_quantity_positive" CHECK ("quantity_kg" > 0),
    CONSTRAINT "chk_food_listings_meals_positive" CHECK ("estimated_meals" > 0),
    CONSTRAINT "chk_food_listings_status_integrity" CHECK (
        ("status" = 'AVAILABLE' AND "claimed_by_id" IS NULL AND "claimed_at" IS NULL AND "picked_up_at" IS NULL)
        OR ("status" = 'CLAIMED' AND "claimed_by_id" IS NOT NULL AND "claimed_at" IS NOT NULL AND "picked_up_at" IS NULL)
        OR ("status" = 'PICKED_UP' AND "claimed_by_id" IS NOT NULL AND "claimed_at" IS NOT NULL AND "picked_up_at" IS NOT NULL)
        OR ("status" = 'EXPIRED')
    )
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "listing_id" UUID,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex (Unique & B-Tree)
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE INDEX "users_role_verification_status_idx" ON "users"("role", "verification_status");

CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

CREATE INDEX "food_listings_status_pickup_deadline_idx" ON "food_listings"("status", "pickup_deadline");
CREATE INDEX "food_listings_restaurant_id_created_at_idx" ON "food_listings"("restaurant_id", "created_at");
CREATE INDEX "food_listings_claimed_by_id_status_idx" ON "food_listings"("claimed_by_id", "status");

CREATE INDEX "notifications_user_id_is_read_created_at_idx" ON "notifications"("user_id", "is_read", "created_at");

-- Spatial GiST indexes for fast ST_DWithin radius matching
CREATE INDEX "idx_users_location_gist" ON "users" USING GIST ("location");
CREATE INDEX "idx_food_listings_location_gist" ON "food_listings" USING GIST ("location");

-- Partial index for the hot nearby-available query
CREATE INDEX "idx_food_listings_available_deadline"
    ON "food_listings"("pickup_deadline")
    WHERE "status" = 'AVAILABLE';

-- AddForeignKey
ALTER TABLE "users"
    ADD CONSTRAINT "users_verified_by_id_fkey"
    FOREIGN KEY ("verified_by_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "refresh_tokens"
    ADD CONSTRAINT "refresh_tokens_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "food_listings"
    ADD CONSTRAINT "food_listings_restaurant_id_fkey"
    FOREIGN KEY ("restaurant_id") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "food_listings"
    ADD CONSTRAINT "food_listings_claimed_by_id_fkey"
    FOREIGN KEY ("claimed_by_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "notifications"
    ADD CONSTRAINT "notifications_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notifications"
    ADD CONSTRAINT "notifications_listing_id_fkey"
    FOREIGN KEY ("listing_id") REFERENCES "food_listings"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
