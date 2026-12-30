import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  HeartHandshake,
  Leaf,
  MapPin,
  ShieldCheck,
  Store,
  TrendingUp,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { PublicImpact } from '../types';

function roleHome(role: string) {
  if (role === 'RESTAURANT') return '/restaurant';
  if (role === 'NGO') return '/ngo';
  return '/admin';
}

export function LandingPage() {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['impact', 'public'],
    queryFn: () => apiFetch<{ impact: PublicImpact }>('/api/impact/public', { skipAuth: true }),
    staleTime: 30_000,
  });

  const impact = data?.impact;

  const counters = [
    {
      label: 'Meals rescued',
      value: impact?.mealsRescued ?? 0,
      suffix: '',
      icon: HeartHandshake,
      accent: 'text-brand-700 bg-brand-50',
    },
    {
      label: 'Surplus food saved',
      value: impact?.foodSavedKg ?? 0,
      suffix: ' kg',
      icon: Leaf,
      accent: 'text-brand-700 bg-brand-50',
    },
    {
      label: 'Verified partners',
      value: (impact?.verifiedRestaurants ?? 0) + (impact?.verifiedNgos ?? 0),
      suffix: '',
      icon: ShieldCheck,
      accent: 'text-harvest-700 bg-harvest-50',
    },
    {
      label: 'Active listings now',
      value: impact?.activeListings ?? 0,
      suffix: '',
      icon: Clock,
      accent: 'text-harvest-700 bg-harvest-50',
    },
  ];

  return (
    <main id="main-content">
      <section className="relative overflow-hidden border-b border-stone-200 bg-gradient-to-br from-brand-50 via-white to-harvest-50">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-white px-3.5 py-1 text-xs font-semibold text-brand-800 shadow-sm">
              <TrendingUp className="h-3.5 w-3.5 text-harvest-600" aria-hidden="true" />
              Real-time local food rescue powered by PostGIS
            </span>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-stone-900 sm:text-6xl">
              Turn surplus meals into{' '}
              <span className="bg-gradient-to-r from-brand-700 to-harvest-600 bg-clip-text text-transparent">
                warm dinners nearby.
              </span>
            </h1>

            <p className="mt-5 text-base leading-relaxed text-stone-600 sm:text-lg">
              FoodBridge connects verified restaurants with nearby NGOs before pickup windows
              close—matching by distance, urgency, and live claim locks so no meal is double-booked
              or wasted.
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              {user ? (
                <Link
                  to={roleHome(user.role)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-brand-700"
                >
                  Open {user.role.toLowerCase()} dashboard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-brand-700"
                  >
                    Start rescuing food
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center rounded-xl border border-stone-300 bg-white px-6 py-3.5 text-sm font-bold text-stone-800 hover:bg-stone-100"
                  >
                    Sign in to dashboard
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="mx-auto mt-14 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {counters.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-card"
              >
                <div className={`inline-flex rounded-xl p-2.5 ${item.accent}`}>
                  <item.icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-4 text-3xl font-extrabold text-stone-900 tabular-nums">
                  {isLoading ? '—' : `${item.value.toLocaleString()}${item.suffix}`}
                </p>
                <p className="mt-1 text-xs font-medium text-stone-600">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
            How FoodBridge works
          </h2>
          <p className="mt-2 text-sm text-stone-600">
            Designed for speed, trust, and zero missed pickups.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              icon: Store,
              title: 'Restaurants post surplus',
              text: 'List extra meals in under a minute with quantity, photo, map pin, and pickup deadline.',
            },
            {
              step: '02',
              icon: MapPin,
              title: 'Nearby NGOs get matched',
              text: 'PostGIS finds verified NGOs in range, ranks by distance and urgency, and sends live Socket.IO alerts.',
            },
            {
              step: '03',
              icon: ShieldCheck,
              title: 'One-claim lock & pickup',
              text: 'Atomic PostgreSQL row locks guarantee two NGOs can never claim the same listing simultaneously.',
            },
          ].map((card) => (
            <div
              key={card.step}
              className="rounded-2xl border border-stone-200 bg-white p-6 shadow-card"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <card.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-xs font-extrabold tracking-widest text-harvest-600 tabular-nums">
                  {card.step}
                </span>
              </div>
              <h3 className="mt-5 text-base font-bold text-stone-900">{card.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">{card.text}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-stone-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-stone-500 sm:flex-row sm:px-6 lg:px-8">
          <p className="font-semibold text-stone-700">FoodBridge — Local Surplus Rescue Network</p>
          <p>Built with React, Leaflet, Express, Socket.IO, Prisma &amp; PostGIS</p>
        </div>
      </footer>
    </main>
  );
}
