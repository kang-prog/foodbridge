import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HeartHandshake, Loader2, Store } from 'lucide-react';
import { ApiError } from '../api/client';
import { LocationPicker } from '../components/map/ListingsMap';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_CENTER } from '../utils/format';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<'RESTAURANT' | 'NGO'>('RESTAURANT');
  const [organizationName, setOrganizationName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notificationRadiusKm, setNotificationRadiusKm] = useState(10);
  const [latitude, setLatitude] = useState(DEFAULT_CENTER[0]);
  const [longitude, setLongitude] = useState(DEFAULT_CENTER[1]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await register({
        role,
        organizationName,
        contactName,
        email,
        password,
        phone: phone.trim() || undefined,
        address,
        latitude,
        longitude,
        notificationRadiusKm,
      });
      navigate(user.role === 'RESTAURANT' ? '/restaurant' : '/ngo');
    } catch (err) {
      if (err instanceof ApiError) {
        const detail = err.details?.[0]?.message;
        setError(detail ? `${err.message}: ${detail}` : err.message);
      } else {
        setError('Could not complete registration. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main id="main-content" className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-card sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
          Join the FoodBridge network
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Accounts start as Pending until verified by an administrator to keep pickups safe.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}

          <fieldset>
            <legend className="text-sm font-semibold text-stone-800">Select your role</legend>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {[
                {
                  id: 'RESTAURANT' as const,
                  title: 'Restaurant',
                  desc: 'Post surplus food',
                  icon: Store,
                },
                {
                  id: 'NGO' as const,
                  title: 'NGO / Shelter',
                  desc: 'Claim nearby pickups',
                  icon: HeartHandshake,
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRole(opt.id)}
                  className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition ${
                    role === opt.id
                      ? 'border-brand-600 bg-brand-50'
                      : 'border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <opt.icon
                    className={`h-6 w-6 shrink-0 ${
                      role === opt.id ? 'text-brand-700' : 'text-stone-500'
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-bold text-stone-900">{opt.title}</p>
                    <p className="text-xs text-stone-600">{opt.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-org" className="block text-sm font-semibold text-stone-800">
                Organization name
              </label>
              <input
                id="reg-org"
                required
                minLength={2}
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
            </div>

            <div>
              <label htmlFor="reg-contact" className="block text-sm font-semibold text-stone-800">
                Contact person
              </label>
              <input
                id="reg-contact"
                required
                minLength={2}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-semibold text-stone-800">
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-sm font-semibold text-stone-800">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-sm font-semibold text-stone-800">
                Phone <span className="font-normal text-stone-500">(optional)</span>
              </label>
              <input
                id="reg-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
              />
            </div>

            {role === 'NGO' && (
              <div>
                <label htmlFor="reg-radius" className="block text-sm font-semibold text-stone-800">
                  Alert radius (km): <span className="tabular-nums text-brand-700">{notificationRadiusKm}</span>
                </label>
                <input
                  id="reg-radius"
                  type="range"
                  min={1}
                  max={30}
                  value={notificationRadiusKm}
                  onChange={(e) => setNotificationRadiusKm(Number(e.target.value))}
                  className="mt-3 w-full accent-brand-600"
                />
              </div>
            )}
          </div>

          <div>
            <label htmlFor="reg-address" className="block text-sm font-semibold text-stone-800">
              Street address
            </label>
            <input
              id="reg-address"
              required
              minLength={4}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-200"
            />
          </div>

          <LocationPicker
            latitude={latitude}
            longitude={longitude}
            onChange={(lat, lng) => {
              setLatitude(lat);
              setLongitude(lng);
            }}
          />

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:bg-stone-300"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Create {role === 'RESTAURANT' ? 'Restaurant' : 'NGO'} account
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-600">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-brand-700 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
