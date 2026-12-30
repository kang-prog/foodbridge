import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Info, X, Zap } from 'lucide-react';
import { API_ORIGIN, getAccessToken } from '../api/client';
import { useAuth } from './AuthContext';
import type { Listing, VerificationStatus } from '../types';

interface ToastMessage {
  id: string;
  title: string;
  message: string;
  tone: 'success' | 'urgent' | 'info';
}

interface SocketContextValue {
  connected: boolean;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
}

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const { user, patchUser } = useAuth();
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 6000);
  }, []);

  useEffect(() => {
    if (!user) {
      setConnected(false);
      return;
    }

    const token = getAccessToken();
    if (!token) return;

    const socket: Socket = io(API_ORIGIN || window.location.origin, {
      auth: { token },
      withCredentials: true,
      // WebSocket transport directly ensures compatibility with Vercel Functions & Nginx proxies
      transports: ['websocket'],
    });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('listing:created', (payload: { listing: Listing }) => {
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      pushToast({
        title: 'New surplus food nearby',
        message: `${payload.listing.restaurantName} posted "${payload.listing.title}" (${payload.listing.distanceKm ?? '?'} km away).`,
        tone: 'urgent',
      });
    });

    socket.on('listing:claimed', (payload: { listing?: Listing }) => {
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['stats'] });
      if (payload.listing) {
        pushToast({
          title: 'Listing claimed',
          message: `${payload.listing.claimedByName ?? 'An NGO'} claimed "${payload.listing.title}".`,
          tone: 'success',
        });
      }
    });

    socket.on('listing:picked_up', (payload: { listing?: Listing }) => {
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['stats'] });
      void queryClient.invalidateQueries({ queryKey: ['impact'] });
      if (payload.listing) {
        pushToast({
          title: 'Pickup completed!',
          message: `${payload.listing.estimatedMeals} meals from "${payload.listing.title}" were rescued.`,
          tone: 'success',
        });
      }
    });

    socket.on('listing:expired', () => {
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['stats'] });
    });

    socket.on('stats:updated', () => {
      void queryClient.invalidateQueries({ queryKey: ['stats'] });
      void queryClient.invalidateQueries({ queryKey: ['impact'] });
    });

    socket.on(
      'account:verified',
      (payload: { verificationStatus: VerificationStatus; verifiedAt: string | null }) => {
        patchUser({
          verificationStatus: payload.verificationStatus,
          verifiedAt: payload.verifiedAt,
        });
        void queryClient.invalidateQueries({ queryKey: ['notifications'] });
        pushToast({
          title:
            payload.verificationStatus === 'VERIFIED'
              ? 'Account verified!'
              : 'Verification status updated',
          message:
            payload.verificationStatus === 'VERIFIED'
              ? 'You can now post or claim surplus food.'
              : 'Please check your organization details.',
          tone: payload.verificationStatus === 'VERIFIED' ? 'success' : 'info',
        });
      }
    );

    return () => {
      socket.disconnect();
      setConnected(false);
    };
  }, [user?.id, queryClient, patchUser, pushToast]);

  return (
    <SocketContext.Provider value={{ connected, pushToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-[1000] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const styles =
            toast.tone === 'success'
              ? 'border-brand-200 bg-white text-stone-900'
              : toast.tone === 'urgent'
                ? 'border-harvest-200 bg-harvest-50 text-stone-900'
                : 'border-stone-200 bg-white text-stone-900';
          const Icon =
            toast.tone === 'success' ? CheckCircle2 : toast.tone === 'urgent' ? Zap : Info;
          const iconColor =
            toast.tone === 'success'
              ? 'text-brand-600'
              : toast.tone === 'urgent'
                ? 'text-harvest-600'
                : 'text-stone-600';

          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-4 shadow-lg ${styles}`}
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{toast.title}</p>
                <p className="mt-0.5 text-xs text-stone-600">{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </SocketContext.Provider>
  );
}

export function useSocket(): SocketContextValue {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
