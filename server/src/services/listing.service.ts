import { NotificationType, type FoodType, type ListingStatus } from '@prisma/client';
import { storageService } from '../middlewares/upload';
import { emitToRole, emitToUser } from '../realtime/socket';
import { listingRepository } from '../repositories/listing.repository';
import { notificationRepository } from '../repositories/notification.repository';
import { userRepository } from '../repositories/user.repository';
import type { AuthUser } from '../types';
import { AppError } from '../utils/errors';

export const listingService = {
  async createListing(
    restaurantId: string,
    input: {
      title: string;
      description?: string;
      foodType: FoodType;
      quantityKg: number;
      estimatedMeals: number;
      pickupAddress: string;
      latitude: number;
      longitude: number;
      pickupDeadline: Date;
      photoUrl?: string | null;
    }
  ) {
    const listing = await listingRepository.create({
      restaurantId,
      title: input.title,
      description: input.description,
      foodType: input.foodType,
      quantityKg: input.quantityKg,
      estimatedMeals: input.estimatedMeals,
      pickupAddress: input.pickupAddress,
      latitude: input.latitude,
      longitude: input.longitude,
      pickupDeadline: input.pickupDeadline,
      photoUrl: input.photoUrl ?? null,
    });

    // Notify only verified NGOs whose notification radius covers this listing
    const nearbyNgos = await userRepository.findNearbyVerifiedNgos(
      input.latitude,
      input.longitude
    );

    if (nearbyNgos.length > 0) {
      await notificationRepository.createMany(
        nearbyNgos.map((ngo) => ({
          userId: ngo.id,
          listingId: listing.id,
          type: NotificationType.LISTING_NEARBY,
          title: 'New surplus food nearby',
          message: `${listing.restaurantName} posted "${listing.title}" (${listing.estimatedMeals} meals, ${ngo.distanceKm} km away).`,
        }))
      );

      for (const ngo of nearbyNgos) {
        emitToUser(ngo.id, 'listing:created', {
          listing: { ...listing, distanceKm: ngo.distanceKm },
        });
      }
    }

    emitToRole('admin', 'stats:updated', { reason: 'listing_created' });

    return listing;
  },

  async getNearbyListings(
    requester: AuthUser,
    query: {
      lat?: number;
      lng?: number;
      radiusKm?: number;
      foodType?: FoodType;
      page: number;
      limit: number;
    }
  ) {
    let latitude = query.lat;
    let longitude = query.lng;
    let radiusKm = query.radiusKm;

    if (latitude === undefined || longitude === undefined || radiusKm === undefined) {
      const profile = await userRepository.findSafeById(requester.id);
      if (latitude === undefined || longitude === undefined) {
        if (profile?.latitude != null && profile?.longitude != null) {
          latitude = profile.latitude;
          longitude = profile.longitude;
        } else if (requester.role === 'ADMIN') {
          latitude = 12.9716;
          longitude = 77.5946;
        } else {
          throw AppError.badRequest(
            'Provide lat and lng query parameters or save your organization location.',
            'LOCATION_REQUIRED'
          );
        }
      }
      if (radiusKm === undefined) {
        radiusKm = profile?.notificationRadiusKm ?? 10;
      }
    }

    const { listings, total } = await listingRepository.findNearby({
      latitude,
      longitude,
      radiusKm,
      foodType: query.foodType,
      page: query.page,
      limit: query.limit,
    });

    return {
      listings,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
      search: { latitude, longitude, radiusKm },
    };
  },

  async getMyListings(
    requester: AuthUser,
    query: { status?: ListingStatus; page: number; limit: number }
  ) {
    const result =
      requester.role === 'RESTAURANT'
        ? await listingRepository.findByRestaurant({
            restaurantId: requester.id,
            status: query.status,
            page: query.page,
            limit: query.limit,
          })
        : await listingRepository.findByClaimer({
            ngoId: requester.id,
            status: query.status,
            page: query.page,
            limit: query.limit,
          });

    return {
      listings: result.listings,
      pagination: {
        page: query.page,
        limit: query.limit,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / query.limit)),
      },
    };
  },

  async getListingById(id: string, requester: AuthUser) {
    const listing = await listingRepository.findById(id);
    if (!listing) {
      throw AppError.notFound('Listing not found');
    }

    if (requester.role === 'RESTAURANT' && listing.restaurantId !== requester.id) {
      throw AppError.forbidden('You can only view your own restaurant listings');
    }

    if (
      requester.role === 'NGO' &&
      listing.status !== 'AVAILABLE' &&
      listing.claimedById !== requester.id
    ) {
      throw AppError.forbidden('You do not have access to this listing');
    }

    return listing;
  },

  async claimListing(listingId: string, ngoId: string) {
    const result = await listingRepository.claimAtomically(listingId, ngoId);

    if (result.outcome === 'NOT_FOUND') {
      throw AppError.notFound('Listing not found');
    }
    if (result.outcome === 'EXPIRED') {
      throw AppError.gone('This listing has already passed its pickup deadline', 'LISTING_EXPIRED');
    }
    if (result.outcome === 'ALREADY_CLAIMED') {
      throw AppError.conflict(
        'This listing has already been claimed by another NGO',
        'ALREADY_CLAIMED'
      );
    }

    const { listing } = result;

    await notificationRepository.create({
      userId: listing.restaurantId,
      listingId: listing.id,
      type: NotificationType.LISTING_CLAIMED,
      title: 'Food listing claimed',
      message: `${listing.claimedByName ?? 'An NGO'} claimed "${listing.title}" for pickup.`,
    });

    emitToUser(listing.restaurantId, 'listing:claimed', { listing });
    emitToRole('ngo', 'listing:claimed', { listingId: listing.id, status: listing.status });
    emitToRole('admin', 'stats:updated', { reason: 'listing_claimed' });

    return listing;
  },

  async markPickedUp(listingId: string, ngoId: string) {
    const result = await listingRepository.markPickedUpAtomically(listingId, ngoId);

    if (result.outcome === 'NOT_FOUND') {
      throw AppError.notFound('Listing not found');
    }
    if (result.outcome === 'NOT_CLAIMER') {
      throw AppError.forbidden('Only the NGO that claimed this listing can mark it picked up');
    }
    if (result.outcome === 'EXPIRED') {
      throw AppError.gone('The pickup deadline for this listing has expired', 'LISTING_EXPIRED');
    }
    if (result.outcome === 'INVALID_STATUS') {
      throw AppError.conflict(
        `Cannot mark listing as picked up from status ${result.status}`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const { listing } = result;

    await notificationRepository.create({
      userId: listing.restaurantId,
      listingId: listing.id,
      type: NotificationType.LISTING_PICKED_UP,
      title: 'Pickup completed',
      message: `${listing.claimedByName ?? 'The NGO'} picked up "${listing.title}" (${listing.estimatedMeals} meals rescued!).`,
    });

    emitToUser(listing.restaurantId, 'listing:picked_up', { listing });
    emitToUser(ngoId, 'listing:picked_up', { listing });
    emitToRole('admin', 'listing:picked_up', { listingId: listing.id });

    return listing;
  },

  async deleteListing(listingId: string, restaurantId: string) {
    const result = await listingRepository.deleteIfAvailable(listingId, restaurantId);

    if (result.outcome === 'NOT_FOUND') {
      throw AppError.notFound('Listing not found');
    }
    if (result.outcome === 'FORBIDDEN') {
      throw AppError.forbidden('You can only delete your own listings');
    }
    if (result.outcome === 'NOT_AVAILABLE') {
      throw AppError.conflict(
        'Only unclaimed available listings can be deleted',
        'CANNOT_DELETE_ACTIVE'
      );
    }

    await storageService.removeFile(result.photoUrl ?? null);
    emitToRole('ngo', 'listing:expired', { listingIds: [listingId] });
    emitToRole('admin', 'stats:updated', { reason: 'listing_deleted' });
  },
};
