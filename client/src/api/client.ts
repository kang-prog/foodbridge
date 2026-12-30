export const API_ORIGIN = ((import.meta.env.VITE_API_ORIGIN as string | undefined) || '').replace(
  /\/$/,
  ''
);

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Array<{ field: string; message: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Array<{ field: string; message: string }>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_ORIGIN}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { accessToken?: string };
        accessToken = data.accessToken ?? null;
        return accessToken;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
  _retried?: boolean;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { skipAuth = false, _retried = false, headers, body, ...rest } = options;

  const finalHeaders = new Headers(headers);
  if (!(body instanceof FormData) && body !== undefined && !finalHeaders.has('Content-Type')) {
    finalHeaders.set('Content-Type', 'application/json');
  }
  if (!skipAuth && accessToken) {
    finalHeaders.set('Authorization', `Bearer ${accessToken}`);
  }

  const res = await fetch(`${API_ORIGIN}${path}`, {
    ...rest,
    body,
    headers: finalHeaders,
    credentials: 'include',
  });

  if (res.status === 401 && !skipAuth && !_retried && !path.startsWith('/api/auth/')) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return apiFetch<T>(path, { ...options, _retried: true });
    }
    onUnauthorized?.();
  }

  if (res.status === 204) {
    return undefined as T;
  }

  let data: Record<string, unknown> | null = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = (await res.json()) as Record<string, unknown>;
  }

  if (!res.ok) {
    const errPayload = data?.error as
      | { code?: string; message?: string; details?: Array<{ field: string; message: string }> }
      | undefined;
    throw new ApiError(
      res.status,
      errPayload?.code || 'REQUEST_FAILED',
      errPayload?.message || `Request failed with status ${res.status}`,
      errPayload?.details
    );
  }

  return data as T;
}
