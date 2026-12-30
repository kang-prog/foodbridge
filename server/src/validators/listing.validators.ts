import { z } from 'zod';

export const foodTypes = [
  'COOKED_MEALS',
  'PRODUCE',
  'BAKERY',
  'DAIRY',
  'PACKAGED',
  'BEVERAGES',
  'OTHER',
] as const;

export const listingStatuses = ['AVAILABLE', 'CLAIMED', 'PICKED_UP', 'EXPIRED'] as const;

export const createListingSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
  description: z.string().trim().max(1000).optional(),
  foodType: z.enum(foodTypes),
  quantityKg: z.coerce.number().positive('Quantity must be greater than 0').max(2000),
  estimatedMeals: z.coerce.number().int().positive('Estimated meals must be at least 1').max(5000),
  pickupAddress: z.string().trim().min(4).max(240),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  pickupDeadline: z.coerce
    .date({ invalid_type_error: 'Provide a valid pickup deadline timestamp' })
    .refine((date) => date.getTime() > Date.now() + 5 * 60 * 1000, {
      message: 'Pickup deadline must be at least 5 minutes in the future',
    })
    .refine((date) => date.getTime() <= Date.now() + 72 * 60 * 60 * 1000, {
      message: 'Pickup deadline cannot be more than 72 hours ahead',
    }),
});

export const nearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().min(0.5).max(50).optional(),
  foodType: z.enum(foodTypes).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const mineQuerySchema = z.object({
  status: z.enum(listingStatuses).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
