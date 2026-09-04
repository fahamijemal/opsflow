import type { PaginatedMeta } from '@opsflow/shared';
import { getAccessToken } from './auth-token';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ||
  'http://localhost:3001';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function rawFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAccessToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(`${API_BASE}${path}`, { ...init, headers });
}

function throwIfError(
  res: Response,
  json: { error?: { code?: string; message?: string } } | null,
): void {
  if (res.ok) return;
  const err = json?.error;
  throw new ApiError(
    res.status,
    err?.code ?? 'REQUEST_FAILED',
    err?.message ?? `Request failed (${res.status})`,
  );
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await rawFetch(path, init);
  const json = (await res.json().catch(() => null)) as
    | { data?: T; error?: { code?: string; message?: string } }
    | T
    | null;

  throwIfError(
    res,
    json && typeof json === 'object' && 'error' in json
      ? (json as { error?: { code?: string; message?: string } })
      : null,
  );

  if (json && typeof json === 'object' && 'data' in json) {
    return (json as { data: T }).data;
  }
  return json as T;
}

export async function apiUpload<T>(path: string, body: FormData): Promise<T> {
  const headers = new Headers();
  const token = getAccessToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers,
    body,
  });
  const json = (await res.json().catch(() => null)) as {
    data?: T;
    error?: { code?: string; message?: string };
  } | null;
  throwIfError(res, json);
  return json?.data as T;
}

/** Authenticated binary download → triggers browser save. */
export async function apiDownload(path: string, fallbackName: string): Promise<void> {
  const { blob, filename } = await apiFetchBlob(path, fallbackName);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Authenticated binary fetch (preview / download). */
export async function apiFetchBlob(
  path: string,
  fallbackName = 'file',
): Promise<{ blob: Blob; filename: string; contentType: string }> {
  const res = await rawFetch(path, { method: 'GET' });
  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as {
      error?: { code?: string; message?: string };
    } | null;
    throwIfError(res, json);
  }
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') ?? '';
  const match = /filename="([^"]+)"/.exec(disposition);
  const filename = match?.[1] || fallbackName;
  const contentType =
    res.headers.get('Content-Type') || blob.type || 'application/octet-stream';
  return { blob, filename, contentType };
}

export async function apiFetchPaginated<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T[]; meta: PaginatedMeta }> {
  const res = await rawFetch(path, init);
  const json = (await res.json().catch(() => null)) as {
    data?: T[];
    meta?: PaginatedMeta;
    error?: { code?: string; message?: string };
  } | null;

  throwIfError(res, json);

  return {
    data: json?.data ?? [],
    meta: json?.meta ?? { page: 1, pageSize: 20, total: 0 },
  };
}
