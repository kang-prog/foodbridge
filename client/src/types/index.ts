export type UserRole = 'RESTAURANT' | 'NGO' | 'ADMIN';
export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';
export type FoodType =
  | 'COOKED_MEALS'
  | 'PRODUCE'
  | 'BAKERY'
  | 'DAIRY'
  | 'PACKAGED'
  | 'BEVERAGES'
  | 'OTHER';
export type ListingStatus = 'AVAILABLE' | 'CLAIMED' | 'PICKED_UP' | 'EXPIRED';
export type NotificationType =
  | 'LISTING_NEARBY'
  | 'LISTING_CLAIMED'
  | 'LISTING_PICKED_UP'
  | 'LISTING_EXPIRED'
  | 'ACCOUNT_STATUS';

export interface User {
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

export interface Listing {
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

export interface NotificationItem {
  id: string;
  userId: string;
  listingId: string | null;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PublicImpact {
  mealsRescued: number;
  foodSavedKg: number;
  completedPickups: number;
  verifiedRestaurants: number;
  verifiedNgos: number;
  activeListings: number;
}

export interface AdminStats extends PublicImpact {
  pendingVerifications: number;
  totalListings: number;
  byStatus: Record<ListingStatus, number>;
  rescueRatePercent: number;
  expiryRatePercent: number;
  co2AvoidedKg: number;
  dailyTrend: Array<{ day: string; meals: number; kg: number; pickups: number }>;
  topRestaurants: Array<{
    id: string;
    organizationName: string;
    meals: number;
    kg: number;
    pickups: number;
  }>;
  topNgos: Array<{
    id: string;
    organizationName: string;
    meals: number;
    kg: number;
    pickups: number;
  }>;
}
