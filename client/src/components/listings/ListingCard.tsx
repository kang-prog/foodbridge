import { Clock, MapPin, Sparkles, Trash2, Users, Utensils } from 'lucide-react';
import type { Listing } from '../../types';
import { assetUrl, FOOD_TYPE_LABELS, formatTimeLeft } from '../../utils/format';
import { StatusBadge } from '../ui/Feedback';

export function ListingCard({
  listing,
  nowMs,
  actions,
  onDelete,
  deleting,
}: {
  listing: Listing;
  nowMs: number;
  actions?: React.ReactNode;
  onDelete?: (id: string) => void;
  deleting?: boolean;
}) {
  const timer = formatTimeLeft(listing.pickupDeadline, nowMs);
  const photo = assetUrl(listing.photoUrl);

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-card transition hover:border-brand-200">
      <div className="relative h-40 w-full bg-gradient-to-br from-brand-50 via-stone-50 to-harvest-50">
        {photo ? (
          <img
            src={photo}
            alt={listing.title}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center text-brand-700/70">
            <Utensils className="h-9 w-9" aria-hidden="true" />
            <span className="mt-1.5 text-xs font-semibold">
              {FOOD_TYPE_LABELS[listing.foodType]}
            </span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <StatusBadge status={listing.status} />
        </div>

        {listing.matchScore !== undefined && (
          <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-stone-900/85 px-2.5 py-0.5 text-xs font-bold text-white backdrop-blur tabular-nums">
            <Sparkles className="h-3 w-3 text-harvest-400" aria-hidden="true" />
            {listing.matchScore}% match
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
              {FOOD_TYPE_LABELS[listing.foodType]}
            </p>
            <h3 className="mt-0.5 text-base font-bold text-stone-900">{listing.title}</h3>
          </div>
        </div>

        <p className="mt-1 text-xs font-medium text-stone-600">{listing.restaurantName}</p>
        {listing.description && (
          <p className="mt-2 line-clamp-2 text-xs text-stone-500">{listing.description}</p>
        )}

        <dl className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-stone-50 p-3 text-xs">
          <div className="flex items-center gap-1.5 text-stone-700">
            <Users className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
            <dd className="font-semibold tabular-nums">{listing.estimatedMeals} meals</dd>
          </div>
          <div className="flex items-center gap-1.5 text-stone-700">
            <span className="font-semibold tabular-nums">{listing.quantityKg} kg</span>
          </div>
          <div className="col-span-2 flex items-center gap-1.5 text-stone-600">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden="true" />
            <dd className="truncate">
              {listing.distanceKm !== undefined ? `${listing.distanceKm} km · ` : ''}
              {listing.pickupAddress}
            </dd>
          </div>
          {(listing.status === 'AVAILABLE' || listing.status === 'CLAIMED') && (
            <div
              className={`col-span-2 flex items-center gap-1.5 font-semibold tabular-nums ${
                timer.isUrgent ? 'text-harvest-700' : 'text-brand-700'
              }`}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <dd>{timer.label}</dd>
            </div>
          )}
        </dl>

        {listing.claimedByName && listing.status !== 'AVAILABLE' && (
          <p className="mt-2.5 text-xs text-stone-600">
            Claimed by <span className="font-semibold text-stone-900">{listing.claimedByName}</span>
          </p>
        )}

        {(actions || onDelete) && (
          <div className="mt-auto flex items-center gap-2 pt-4">
            <div className="flex-1">{actions}</div>
            {onDelete && listing.status === 'AVAILABLE' && (
              <button
                type="button"
                disabled={deleting}
                onClick={() => onDelete(listing.id)}
                aria-label={`Delete ${listing.title}`}
                className="rounded-xl border border-stone-200 p-2.5 text-stone-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
