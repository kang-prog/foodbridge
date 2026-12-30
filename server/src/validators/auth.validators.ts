import { z } from 'zod';

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid identifier format'),
});

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters'),
  // Strictly disallow self-registration as ADMIN
  role: z.enum(['RESTAURANT', 'NGO']),
  organizationName: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(6).max(30).optional(),
  address: z.string().trim().min(4).max(240),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  notificationRadiusKm: z.coerce.number().min(1).max(50).default(10),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z
  .object({
    organizationName: z.string().trim().min(2).max(120).optional(),
    contactName: z.string().trim().min(2).max(100).optional(),
    phone: z.string().trim().min(6).max(30).optional(),
    address: z.string().trim().min(4).max(240).optional(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    notificationRadiusKm: z.coerce.number().min(1).max(50).optional(),
  })
  .refine(
    (data) => (data.latitude === undefined) === (data.longitude === undefined),
    { message: 'Provide both latitude and longitude together', path: ['latitude'] }
  );
