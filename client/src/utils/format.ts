import type { FoodType, ListingStatus } from '../types';

export const FOOD_TYPE_LABELS: Record<FoodType, string> = {
  COOKED_MEALS: 'Cooked Meals',
  PRODUCE: 'Fresh Produce',
  BAKERY: 'Bakery',
  DAIRY: 'Dairy',
  PACKAGED: 'Packaged',
  BEVERAGES: 'Beverages',
  OTHER: 'Other',
};

export const STATUS_CONFIG: Record<
  ListingStatus,
  { label: string; className: string; dotColor: string }
> = {
  AVAILABLE: {
    label: 'Available',
    className: 'bg-brand-50 text-brand-800 border-brand-200',
    dotColor: 'bg-brand-600',
  },
  CLAIMED: {
    label: 'Claimed',
    className: 'bg-harvest-50 text-harvest-700 border-harvest-200',
    dotColor: 'bg-harvest-600',
  },
  PICKED_UP: {
    label: 'Picked up',
    className: 'bg-teal-50 text-teal-800 border-teal-200',
    dotColor: 'bg-teal-600',
  },
  EXPIRED: {
    label: 'Expired',
    className: 'bg-red-50 text-red-700 border-red-200',
    dotColor: 'bg-red-600',
  },
};

export function formatTimeLeft(deadlineIso: string, nowMs: number): {
  label: string;
  isUrgent: boolean;
  isExpired: boolean;
} {
  const diffMs = new Date(deadlineIso).getTime() - nowMs;
  if (diffMs <= 0) {
    return { label: 'Expired', isUrgent: true, isExpired: true };
  }

  const totalMinutes = Math.floor(diffMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const seconds = Math.floor((diffMs % 60_000) / 1000);

  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return { label: `${days}d ${hours % 24}h left`, isUrgent: false, isExpired: false };
  }
  if (hours > 0) {
    return {
      label: `${hours}h ${String(minutes).padStart(2, '0')}m left`,
      isUrgent: hours < 1 || (hours === 1 && minutes <= 30),
      isExpired: false,
    };
  }
  return {
    label: `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')} left`,
    isUrgent: true,
    isExpired: false,
  };
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function assetUrl(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const origin = (import.meta.env.VITE_API_ORIGIN as string | undefined) || '';
  return `${origin.replace(/\/$/, '')}${path}`;
}

export const DEFAULT_CENTER: [number, number] = [12.9716, 77.5946];
