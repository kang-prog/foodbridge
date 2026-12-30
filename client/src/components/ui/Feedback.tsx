import { AlertCircle, CheckCircle2, Clock, PackageCheck, XCircle } from 'lucide-react';
import type { ListingStatus, VerificationStatus } from '../../types';
import { STATUS_CONFIG } from '../../utils/format';

export function StatusBadge({ status }: { status: ListingStatus }) {
  const cfg = STATUS_CONFIG[status];
  const Icon =
    status === 'AVAILABLE'
      ? CheckCircle2
      : status === 'CLAIMED'
        ? Clock
        : status === 'PICKED_UP'
          ? PackageCheck
          : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {cfg.label}
    </span>
  );
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  if (status === 'VERIFIED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-800">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Verified
      </span>
    );
  }
  if (status === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-harvest-200 bg-harvest-50 px-2.5 py-0.5 text-xs font-semibold text-harvest-700">
      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
      Pending
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-stone-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-stone-600">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
    >
      <div className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg bg-red-100 px-3 py-1 text-xs font-semibold text-red-900 hover:bg-red-200"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-64 animate-pulse rounded-2xl border border-stone-200 bg-white p-5"
        >
          <div className="h-28 rounded-xl bg-stone-100" />
          <div className="mt-4 h-4 w-2/3 rounded bg-stone-100" />
          <div className="mt-2 h-3 w-1/2 rounded bg-stone-100" />
          <div className="mt-5 h-9 rounded-lg bg-stone-100" />
        </div>
      ))}
    </div>
  );
}

export function VerificationNotice({ status }: { status: VerificationStatus }) {
  if (status === 'VERIFIED') return null;

  const isRejected = status === 'REJECTED';
  return (
    <div
      role="status"
      className={`mb-6 flex items-start gap-3 rounded-2xl border p-4 ${
        isRejected
          ? 'border-red-200 bg-red-50 text-red-900'
          : 'border-harvest-200 bg-harvest-50 text-harvest-900'
      }`}
    >
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div>
        <h2 className="text-sm font-semibold">
          {isRejected ? 'Account verification rejected' : 'Account pending admin verification'}
        </h2>
        <p className="mt-1 text-xs leading-relaxed opacity-90">
          {isRejected
            ? 'Your organization could not be verified. Please contact an administrator before posting or claiming surplus food.'
            : 'An admin needs to approve your organization before you can post or claim food listings. Your dashboard will unlock live the moment you are verified.'}
        </p>
      </div>
    </div>
  );
}
