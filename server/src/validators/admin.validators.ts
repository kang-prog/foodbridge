import { z } from 'zod';

export const adminUsersQuerySchema = z.object({
  role: z.enum(['RESTAURANT', 'NGO', 'ADMIN']).optional(),
  verificationStatus: z.enum(['PENDING', 'VERIFIED', 'REJECTED']).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const verifyUserSchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED']),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
