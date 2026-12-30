import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, UtensilsCrossed } from 'lucide-react';
import { ApiError, apiFetch } from '../api/client';
import { CreateListingForm } from '../components/listings/CreateListingForm';
import { ListingCard } from '../components/listings/ListingCard';
import {
  CardSkeleton,
  EmptyState,
  ErrorBanner,
  VerificationNotice,
} from '../components/ui/Feedback';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useNow } from '../hooks/useNow';
import type { Listing, ListingStatus } from '../types';

const STATUS_TABS: Array<{ key: 'ALL' | ListingStatus; label: string }> = [
  { key: 'ALL', label: 'All' },
  { key: 'AVAILABLE', label: 'Available' },
  { key: 'CLAIMED', label: 'Claimed' },
  { key: 'PICKED_UP', label: 'Picked up' },
  { key: 'EXPIRED', label: 'Expired' },
];

export function RestaurantDashboard() {
  const { user } = useAuth();
  const { pushToast } = useSocket();
  const queryClient = useQueryClient();
  const now = useNow(1000);

  const [statusFilter, setStatusFilter] = useState<'ALL' | ListingStatus>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const queryPath =
    statusFilter === 'ALL' ? '/api/listings/mine?limit=50' : `/api/listings/mine?status=${statusFilter}&limit=50`;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['listings', 'mine', statusFilter],
    queryFn: () => apiFetch<{ listings: Listing[] }>(queryPath),
  });

  const createMutation = useMutation({
    mutationFn: (formData: FormData) =>
      apiFetch<{ listing: Listing }>('/api/listings', { method: 'POST', body: formData }),
    onSuccess: () => {
      setFormError(null);
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      void queryClient.invalidateQueries({ queryKey: ['impact'] });
      pushToast({
        title: 'Listing published',
        message: 'Nearby verified NGOs have been alerted in real time.',
        tone: 'success',
      });
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        const detail = err.details?.[0]?.message;
        setFormError(detail ? `${err.message}: ${detail}` : err.message);
      } else {
        setFormError('Failed to publish listing.');
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/api/listings/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      pushToast({
        title: 'Listing removed',
        message: 'Your unclaimed listing was deleted.',
        tone: 'info',
      });
    },
    onError: (err) => {
      pushToast({
        title: 'Could not delete',
        message: err instanceof ApiError ? err.message : 'Try again later.',
        tone: 'info',
      });
    },
  });

  const listings = data?.listings ?? [];
  const rescuedMeals = listings
    .filter((l) => l.status === 'PICKED_UP')
    .reduce((sum, l) => sum + l.estimatedMeals, 0);
  const activeCount = listings.filter((l) => l.status === 'AVAILABLE').length;
  const claimedCount = listings.filter((l) => l.status === 'CLAIMED').length;

  return (
    <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {user && <VerificationNotice status={user.verificationStatus} />}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
            Restaurant Dashboard
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Post surplus food before closing and track live NGO pickups.
          </p>
        </div>

        <button
          type="button"
          disabled={user?.verificationStatus !== 'VERIFIED'}
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-stone-300"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Post surplus food
        </button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Active listings', value: activeCount, accent: 'text-brand-700' },
          { label: 'Awaiting pickup', value: claimedCount, accent: 'text-harvest-700' },
          { label: 'Meals rescued (this view)', value: rescuedMeals, accent: 'text-teal-700' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
            <p className="text-xs font-semibold text-stone-500">{stat.label}</p>
            <p className={`mt-2 text-3xl font-extrabold tabular-nums ${stat.accent}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Filter listings by status">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={statusFilter === tab.key}
            onClick={() => setStatusFilter(tab.key)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              statusFilter === tab.key
                ? 'bg-stone-900 text-white'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {error && (
          <ErrorBanner
            message={error instanceof ApiError ? error.message : 'Failed to load listings.'}
            onRetry={() => void refetch()}
          />
        )}

        {isLoading ? (
          <CardSkeleton count={3} />
        ) : listings.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="No listings here yet"
            description={
              statusFilter === 'ALL'
                ? 'Post your first surplus batch to alert nearby verified NGOs instantly.'
                : `You have no ${statusFilter.toLowerCase().replace('_', ' ')} listings right now.`
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                nowMs={now}
                deleting={deleteMutation.isPending}
                onDelete={(id) => deleteMutation.mutate(id)}
              />
            ))}
          </div>
        )}
      </div>

      <Modal open={modalOpen} title="Post surplus food listing" onClose={() => setModalOpen(false)}>
        <CreateListingForm
          defaultAddress={user?.address ?? ''}
          defaultLat={user?.latitude ?? null}
          defaultLng={user?.longitude ?? null}
          submitting={createMutation.isPending}
          error={formError}
          onSubmit={(fd) => createMutation.mutate(fd)}
        />
      </Modal>
    </main>
  );
}
