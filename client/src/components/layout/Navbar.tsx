import { Link, useNavigate } from 'react-router-dom';
import { Leaf, LogOut, Menu, Wifi, WifiOff, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { NotificationBell } from './NotificationBell';
import { VerificationBadge } from '../ui/Feedback';

function dashboardPath(role?: string) {
  if (role === 'RESTAURANT') return '/restaurant';
  if (role === 'NGO') return '/ngo';
  if (role === 'ADMIN') return '/admin';
  return '/';
}

export function Navbar() {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand-700 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 text-stone-900">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <Leaf className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-extrabold tracking-tight">
            Food<span className="text-brand-700">Bridge</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-3 md:flex" aria-label="Primary navigation">
          {user ? (
            <>
              <Link
                to={dashboardPath(user.role)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100 hover:text-stone-900"
              >
                Dashboard
              </Link>
              <span
                title={connected ? 'Live updates connected' : 'Reconnecting live updates'}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                  connected
                    ? 'bg-brand-50 text-brand-700'
                    : 'bg-stone-100 text-stone-500'
                }`}
              >
                {connected ? (
                  <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {connected ? 'Live' : 'Offline'}
              </span>
              {user.role !== 'ADMIN' && <VerificationBadge status={user.verificationStatus} />}
              <NotificationBell />
              <div className="ml-1 flex items-center gap-3 border-l border-stone-200 pl-3">
                <div className="text-right">
                  <p className="text-xs font-bold text-stone-900">{user.organizationName}</p>
                  <p className="text-[11px] font-medium text-stone-500">{user.role}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Log out"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
              >
                Join FoodBridge
              </Link>
            </>
          )}
        </nav>

        <div className="flex items-center gap-2 md:hidden">
          {user && <NotificationBell />}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            className="rounded-xl border border-stone-200 p-2 text-stone-700"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-stone-200 bg-white px-4 py-4 md:hidden">
          {user ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-stone-900">{user.organizationName}</p>
                  <p className="text-xs text-stone-500">{user.role}</p>
                </div>
                {user.role !== 'ADMIN' && <VerificationBadge status={user.verificationStatus} />}
              </div>
              <Link
                to={dashboardPath(user.role)}
                onClick={() => setMenuOpen(false)}
                className="rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-800"
              >
                Go to Dashboard
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  void handleLogout();
                }}
                className="flex items-center justify-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-700"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="rounded-xl border border-stone-200 px-4 py-2.5 text-center text-sm font-semibold text-stone-800"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                onClick={() => setMenuOpen(false)}
                className="rounded-xl bg-brand-600 px-4 py-2.5 text-center text-sm font-semibold text-white"
              >
                Join FoodBridge
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
