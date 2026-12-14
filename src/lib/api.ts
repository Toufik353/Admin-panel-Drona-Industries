import type { Admin } from './types';

/** Error returned by the API, with optional per-field messages for forms. */
export class ApiError extends Error {
  status: number;
  code?: string;
  fields?: Record<string, string>;
  constructor(status: number, message: string, code?: string, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  form?: FormData;
  query?: Record<string, string | number | undefined | null>;
  /** Public endpoints skip the bearer token and the refresh-on-401 retry. */
  auth?: boolean;
  signal?: AbortSignal;
};

// The access token lives only in memory; the refresh token is an httpOnly cookie.
let accessToken: string | null = null;
let refreshInFlight: Promise<Admin | null> | null = null;
let onSessionLost: () => void = () => {};

export const setSessionLostHandler = (fn: () => void) => {
  onSessionLost = fn;
};
// The refresh cookie is httpOnly and invisible to scripts, so a non-secret marker records
// whether this browser has signed in. It avoids a pointless (and noisy) 401 on a cold start.
const SESSION_HINT = 'pd_session';
const hasSessionHint = () => localStorage.getItem(SESSION_HINT) === '1';

export const setAccessToken = (token: string | null) => {
  accessToken = token;
  if (token) localStorage.setItem(SESSION_HINT, '1');
  else localStorage.removeItem(SESSION_HINT);
};

function buildUrl(path: string, query?: Options['query']) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  }
  const qs = params.toString();
  return `/api${path}${qs ? `?${qs}` : ''}`;
}

function send(path: string, o: Options) {
  const headers: Record<string, string> = {};
  if (o.auth !== false && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (o.body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(buildUrl(path, o.query), {
    method: o.method ?? 'GET',
    headers,
    body: o.form ?? (o.body !== undefined ? JSON.stringify(o.body) : undefined),
    credentials: 'same-origin',
    signal: o.signal,
  });
}

async function toError(res: Response) {
  let message = res.status >= 500 ? 'The server ran into a problem. Please try again.' : 'The request failed.';
  let code: string | undefined;
  let fields: Record<string, string> | undefined;
  try {
    const data = await res.json();
    if (data?.error?.message) message = data.error.message;
    code = data?.error?.code;
    fields = data?.error?.fields;
  } catch {
    /* non-JSON error body */
  }
  return new ApiError(res.status, message, code, fields);
}

/** Exchanges the refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshSession(): Promise<Admin | null> {
  if (!hasSessionHint()) return Promise.resolve(null);
  refreshInFlight ??= (async () => {
    try {
      const attempt = () => fetch('/api/admin/auth/refresh', { method: 'POST', credentials: 'same-origin' });
      let res = await attempt();
      if (res.status === 401) {
        // Another tab may have rotated the cookie a moment ago; the new one is already in the jar.
        await new Promise((r) => setTimeout(r, 400));
        res = await attempt();
      }
      if (!res.ok) {
        if (res.status === 401) setAccessToken(null);
        return null;
      }
      const data = await res.json();
      setAccessToken(data.accessToken);
      return data.admin as Admin;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

async function request(path: string, o: Options): Promise<Response> {
  let res: Response;
  try {
    res = await send(path, o);
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  if (res.status === 401 && o.auth !== false) {
    const admin = await refreshSession();
    if (!admin) {
      onSessionLost();
      throw await toError(res);
    }
    res = await send(path, o);
  }
  if (!res.ok) throw await toError(res);
  return res;
}

export async function api<T = unknown>(path: string, o: Options = {}): Promise<T> {
  const res = await request(path, o);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function apiBlob(path: string, o: Options = {}): Promise<Blob> {
  return (await request(path, o)).blob();
}

/** Fetches a protected file and hands it to the browser as a download. */
export async function downloadFile(path: string, filename: string, query?: Options['query']) {
  const blob = await apiBlob(path, { query });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const errorMessage = (err: unknown) =>
  err instanceof Error ? err.message : 'Something went wrong. Please try again.';
