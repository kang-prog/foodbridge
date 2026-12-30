import type { UserRole, VerificationStatus } from '@prisma/client';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  verificationStatus: VerificationStatus;
}

export interface SafeUserDTO {
  id: string;
  email: string;
  role: UserRole;
  organizationName: string;
  contactName: string;
  phone: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  notificationRadiusKm: number;
  verificationStatus: VerificationStatus;
  verifiedAt: string | null;
  createdAt: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
