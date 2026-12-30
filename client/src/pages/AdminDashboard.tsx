import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Leaf, ShieldCheck, Users, X } from 'lucide-react';
import { ApiError, apiFetch } from '../api/client';
import { ErrorBanner, VerificationBadge } from '../components/ui/Feedback';
import { useSocket } from '../context/SocketContext';
import type { AdminStats, User, VerificationStatus } from '../types';

export function AdminDashboard() {
  const queryClient = useQueryClient();
  const { pushToast } = useSocket();
  const [statusFilter, setStatusFilter] = useState<'ALL' | VerificationStatus>('PENDING');

  const statsQuery = useQuery({
    queryKey: ['stats', 'admin'],
    queryFn: () => apiFetch<{ stats: AdminStats }>('/api/admin/stats'),
  });

  const usersQuery = useQuery({
    queryKey: ['admin', 'users', statusFilter],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '50' });
      if (statusFilter !== 'ALL') params.set('verificationStatus', statusFilter);
      return apiFetch<{ users: User[] }>(`/api/admin/users?${params.toString()}`);
    },
  });

  const verifyMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'VERIFIED' | 'REJECTED' }) =>
      apiFetch<{ user: User }>(`/api/admin/users/${id}/verification`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      void queryClient.invalidateQueries({ queryKey: ['stats'] });
      void queryClient.invalidateQueries({ queryKey: ['impact'] });
      pushToast({
        title: `Account ${res.user.verificationStatus.toLowerCase()}`,
        message: `${res.user.organizationName} has been notified live.`,
        tone: res.user.verificationStatus === 'VERIFIED' ? 'success' : 'info',
      });
    },
  });

  const stats = statsQuery.data?.stats;
  const users = (usersQuery.data?.users ?? []).filter((u) => u.role !== 'ADMIN');

  return (
    <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
            Admin Impact &amp; Verification
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Verify partner organizations and monitor real-time food rescue performance.
          </p>
        </div>
        <a
          href="/api/docs"
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
        >
          OpenAPI Docs
        </a>
      </div>

      {statsQuery.error && (
        <div className="mt-4">
          <ErrorBanner
            message={
              statsQuery.error instanceof ApiError
                ? statsQuery.error.message
                : 'Failed to load impact statistics.'
            }
            onRetry={() => void statsQuery.refetch()}
          />
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Meals rescued',
            value: stats ? stats.mealsRescued.toLocaleString() : '—',
            sub: `${stats?.completedPickups ?? 0} completed pickups`,
            icon: Users,
            tone: 'text-brand-700 bg-brand-50',
          },
          {
            label: 'Food saved',
            value: stats ? `${stats.foodSavedKg.toLocaleString()} kg` : '—',
            sub: `~${stats?.co2AvoidedKg ?? 0} kg CO2e avoided`,
            icon: Leaf,
            tone: 'text-brand-700 bg-brand-50',
          },
          {
            label: 'Rescue rate',
            value: stats ? `${stats.rescueRatePercent}%` : '—',
            sub: `${stats?.expiryRatePercent ?? 0}% expired overall`,
            icon: ShieldCheck,
            tone: 'text-teal-700 bg-teal-50',
          },
          {
            label: 'Pending approvals',
            value: stats ? stats.pendingVerifications : '—',
            sub: `${stats?.verifiedRestaurants ?? 0} restaurants · ${stats?.verifiedNgos ?? 0} NGOs`,
            icon: ShieldCheck,
            tone: 'text-harvest-700 bg-harvest-50',
          },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
            <div className={`inline-flex rounded-xl p-2 ${card.tone}`}>
              <card.icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-2xl font-extrabold text-stone-900 tabular-nums">{card.value}</p>
            <p className="text-xs font-semibold text-stone-700">{card.label}</p>
            <p className="mt-0.5 text-[11px] text-stone-500">{card.sub}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card lg:col-span-2">
          <h2 className="text-sm font-bold text-stone-900">Meals rescued (last 14 days)</h2>
          <div className="mt-4 h-64 w-full">
            {stats?.dailyTrend && stats.dailyTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.dailyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#57534e' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#57534e' }} />
                  <Tooltip />
                  <Bar dataKey="meals" name="Meals rescued" fill="#16a34a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-stone-500">
                No completed pickups recorded in the last 14 days.
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-card">
          <h2 className="text-sm font-bold text-stone-900">Listing breakdown</h2>
          <div className="mt-4 space-y-3 text-sm">
            {(['AVAILABLE', 'CLAIMED', 'PICKED_UP', 'EXPIRED'] as const).map((key) => {
              const count = stats?.byStatus[key] ?? 0;
              const pct = stats?.totalListings
                ? Math.round((count / stats.totalListings) * 100)
                : 0;
              const barColor =
                key === 'AVAILABLE'
                  ? 'bg-brand-600'
                  : key === 'CLAIMED'
                    ? 'bg-harvest-500'
                    : key === 'PICKED_UP'
                      ? 'bg-teal-600'
                      : 'bg-red-500';
              return (
                <div key={key}>
                  <div className="flex justify-between text-xs font-semibold text-stone-700">
                    <span>{key.replace('_', ' ')}</span>
                    <span className="tabular-nums">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
                    <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <h3 className="mt-6 text-xs font-bold uppercase tracking-wide text-stone-500">
            Top restaurants
          </h3>
          <ul className="mt-2 space-y-1.5 text-xs">
            {(stats?.topRestaurants ?? []).map((r) => (
              <li key={r.id} className="flex justify-between text-stone-700">
                <span className="truncate pr-2 font-medium">{r.organizationName}</span>
                <span className="shrink-0 font-bold text-brand-700 tabular-nums">
                  {r.meals} meals
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-8 rounded-2xl border border-stone-200 bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 p-5">
          <h2 className="text-base font-bold text-stone-900">Partner Verification Queue</h2>
          <div className="flex flex-wrap gap-1.5">
            {(['PENDING', 'VERIFIED', 'REJECTED', 'ALL'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  statusFilter === status
                    ? 'bg-stone-900 text-white'
                    : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-5 py-3">Organization</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Contact</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-sm text-stone-500">
                    No partner accounts match this filter.
                  </td>
                </tr>
              ) : (
                users.map((partner) => (
                  <tr key={partner.id} className="hover:bg-stone-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-stone-900">{partner.organizationName}</p>
                      <p className="text-xs text-stone-500">{partner.address}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-stone-700">
                      {partner.role}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-xs font-medium text-stone-800">{partner.contactName}</p>
                      <p className="text-xs text-stone-500">{partner.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <VerificationBadge status={partner.verificationStatus} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex gap-2">
                        {partner.verificationStatus !== 'VERIFIED' && (
                          <button
                            type="button"
                            disabled={verifyMutation.isPending}
                            onClick={() =>
                              verifyMutation.mutate({ id: partner.id, status: 'VERIFIED' })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-700"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Approve
                          </button>
                        )}
                        {partner.verificationStatus !== 'REJECTED' && (
                          <button
                            type="button"
                            disabled={verifyMutation.isPending}
                            onClick={() =>
                              verifyMutation.mutate({ id: partner.id, status: 'REJECTED' })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
