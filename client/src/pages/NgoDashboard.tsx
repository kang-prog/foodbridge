import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, LayoutGrid, Loader2, Map as MapIcon, PackageCheck, Search } from 'lucide-react';
import { ApiError, apiFetch } from '../api/client';
import { ListingCard } from '../components/listings/ListingCard';
import { ListingsMap } from '../components/map/ListingsMap';
import {
  CardSkeleton,
  EmptyState,
  ErrorBanner,
  VerificationNotice,
} from '../components/ui/Feedback';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useNow } from '../hooks/useNow';
import type { FoodType, Listing } from '../types';
import { DEFAULT_CENTER, FOOD_TYPE_LABELS } from '../utils/format';

export function NgoDashboard() {
  const { user } = useAuth();
  const { pushToast } = useSocket();
  const queryClient = useQueryClient();
  const now = useNow(1000);

  const [tab, setTab] = useState<'nearby' | 'claims'>('nearby');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [radiusKm, setRadiusKm] = useState<number>(user?.notificationRadiusKm ?? 10);
  const [foodType, setFoodType] = useState<FoodType | ''>('');
  const [activeId, setActiveId] = useState<string | null>(null);

  const center: [number, number] =
    user?.latitude != null && user?.longitude != null
      ? [user.latitude, user.longitude]
      : DEFAULT_CENTER;

  const nearbyQuery = useQuery({
    queryKey: ['listings', 'nearby', center[0], center[1], radiusKm, foodType],
    queryFn: () => {
      const params = new URLSearchParams({
        lat: String(center[0]),
        lng: String(center[1]),
        radiusKm: String(radiusKm),
        limit: '40',
      });
      if (foodType) params.set('foodType', foodType);
      return apiFetch<{ listings: Listing[] }>(`/api/listings/nearby?${params.toString()}`);
    },
    enabled: tab === 'nearby',
  });

  const claimsQuery = useQuery({
    queryKey: ['listings', 'mine', 'ngo'],
    queryFn: () => apiFetch<{ listings: Listing[] }>('/api/listings/mine?limit=50'),
    enabled: tab === 'claims',
  });

  const claimMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ listing: Listing }>(`/api/listings/${id}/claim`, { method: 'POST' }),
    onMutate: (id) => setActiveId(id),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      pushToast({
        title: 'Pickup reserved!',
        message: `You claimed "${res.listing.title}". Please pick up before the deadline.`,
        tone: 'success',
      });
      setTab('claims');
    },
    onError: (err) => {
      void queryClient.invalidateQueries({ queryKey: ['listings', 'nearby'] });
      pushToast({
        title: err instanceof ApiError && err.status === 409 ? 'Already claimed' : 'Claim failed',
        message: err instanceof ApiError ? err.message : 'Unable to claim listing.',
        tone: 'urgent',
      });
    },
    onSettled: () => setActiveId(null),
  });

  const pickupMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ listing: Listing }>(`/api/listings/${id}/pickup`, { method: 'POST' }),
    onMutate: (id) => setActiveId(id),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      void queryClient.invalidateQueries({ queryKey: ['impact'] });
      pushToast({
        title: 'Thank you for rescuing!',
        message: `Marked "${res.listing.title}" (${res.listing.estimatedMeals} meals) as picked up.`,
        tone: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        title: 'Pickup update failed',
        message: err instanceof ApiError ? err.message : 'Unable to complete pickup.',
        tone: 'info',
      });
    },
    onSettled: () => setActiveId(null),
  });

  const isVerified = user?.verificationStatus === 'VERIFIED';
  const nearbyListings = nearbyQuery.data?.listings ?? [];
  const claimedListings = claimsQuery.data?.listings ?? [];

  return (
    <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {user && <VerificationNotice status={user.verificationStatus} />}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
            NGO Rescue Feed
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Ranked by 60% distance + 40% pickup urgency. Live alerts arrive automatically.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'nearby'}
            onClick={() => setTab('nearby')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              tab === 'nearby' ? 'bg-brand-600 text-white' : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            Nearby Available
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'claims'}
            onClick={() => setTab('claims')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              tab === 'claims' ? 'bg-brand-600 text-white' : 'text-stone-700 hover:bg-stone-100'
            }`}
          >
            My Claims
          </button>
        </div>
      </div>

      {tab === 'nearby' ? (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-card">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <label htmlFor="radius-filter" className="block text-xs font-semibold text-stone-600">
                  Radius: <span className="text-brand-700 tabular-nums">{radiusKm} km</span>
                </label>
                <input
                  id="radius-filter"
                  type="range"
                  min={1}
                  max={50}
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="mt-1 w-40 accent-brand-600"
                />
              </div>

              <div>
                <label htmlFor="type-filter" className="block text-xs font-semibold text-stone-600">
                  Food type
                </label>
                <select
                  id="type-filter"
                  value={foodType}
                  onChange={(e) => setFoodType(e.target.value as FoodType | '')}
                  className="mt-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium"
                >
                  <option value="">All types</option>
                  {Object.entries(FOOD_TYPE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="inline-flex rounded-xl border border-stone-200 bg-stone-50 p-1">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                  viewMode === 'list' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                aria-pressed={viewMode === 'map'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                  viewMode === 'map' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Map
              </button>
            </div>
          </div>

          <div className="mt-6">
            {nearbyQuery.error && (
              <ErrorBanner
                message={
                  nearbyQuery.error instanceof ApiError
                    ? nearbyQuery.error.message
                    : 'Failed to load nearby listings.'
                }
                onRetry={() => void nearbyQuery.refetch()}
              />
            )}

            {nearbyQuery.isLoading ? (
              <CardSkeleton count={3} />
            ) : nearbyListings.length === 0 ? (
              <EmptyState
                icon={Search}
                title="No surplus food within range"
                description={`Try expanding your radius beyond ${radiusKm} km or clearing the food type filter.`}
              />
            ) : viewMode === 'map' ? (
              <ListingsMap
                center={center}
                listings={nearbyListings}
                canClaim={isVerified}
                claimingId={claimMutation.isPending ? activeId : null}
                onClaim={(id) => claimMutation.mutate(id)}
              />
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {nearbyListings.map((listing) => (
                  <ListingCard
                    key={listing.id}
                    listing={listing}
                    nowMs={now}
                    actions={
                      <button
                        type="button"
                        disabled={!isVerified || (claimMutation.isPending && activeId === listing.id)}
                        onClick={() => claimMutation.mutate(listing.id)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-stone-300"
                      >
                        {claimMutation.isPending && activeId === listing.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        )}
                        {isVerified ? 'Claim pickup' : 'Verification required'}
                      </button>
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="mt-6">
          {claimsQuery.error && (
            <ErrorBanner
              message={
                claimsQuery.error instanceof ApiError
                  ? claimsQuery.error.message
                  : 'Failed to load claimed listings.'
              }
              onRetry={() => void claimsQuery.refetch()}
            />
          )}

          {claimsQuery.isLoading ? (
            <CardSkeleton count={3} />
          ) : claimedListings.length === 0 ? (
            <EmptyState
              icon={PackageCheck}
              title="No claimed pickups yet"
              description="Head to Nearby Available to claim surplus food before its pickup window closes."
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {claimedListings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  nowMs={now}
                  actions={
                    listing.status === 'CLAIMED' ? (
                      <button
                        type="button"
                        disabled={pickupMutation.isPending && activeId === listing.id}
                        onClick={() => pickupMutation.mutate(listing.id)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-harvest-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-harvest-700 disabled:bg-stone-300"
                      >
                        {pickupMutation.isPending && activeId === listing.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <PackageCheck className="h-4 w-4" aria-hidden="true" />
                        )}
                        Mark picked up
                      </button>
                    ) : undefined
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
