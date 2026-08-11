'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, FileObjectDto } from '@opsflow/shared';
import { API_PATHS, FILE_MAX_BYTES } from '@opsflow/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FilesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setHasToken(!!getAccessToken());
  }, []);

  useEffect(() => {
    if (hasToken === false) {
      router.replace('/login');
    }
  }, [hasToken, router]);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: hasToken === true,
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  useEffect(() => {
    if (meQuery.isError) {
      clearAccessToken();
      router.replace('/login');
    }
  }, [meQuery.isError, router]);

  const canWrite = meQuery.data?.permissions.includes('files:write') ?? false;
  const canRead = meQuery.data?.permissions.includes('files:read') ?? false;

  const filesQuery = useQuery({
    queryKey: ['files', { page, pageSize }],
    enabled: hasToken === true && !!meQuery.data && canRead,
    queryFn: () =>
      apiFetchPaginated<FileObjectDto>(
        `${API_PATHS.files}?page=${page}&pageSize=${pageSize}`,
      ),
  });

  const uploadMutation = useMutation({
    mutationFn: async (selected: File) => {
      const token = getAccessToken();
      const body = new FormData();
      body.append('file', selected);
      const API_BASE =
        process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ||
        'http://localhost:3001';
      const res = await fetch(`${API_BASE}${API_PATHS.files}`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body,
      });
      const json = (await res.json().catch(() => null)) as {
        data?: FileObjectDto;
        error?: { code?: string; message?: string };
      } | null;
      if (!res.ok) {
        throw new ApiError(
          res.status,
          json?.error?.code ?? 'REQUEST_FAILED',
          json?.error?.message ?? `Request failed (${res.status})`,
        );
      }
      return json?.data as FileObjectDto;
    },
    onSuccess: async () => {
      setFile(null);
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey: ['files'] });
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        return;
      }
      setFormError('Failed to upload file');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiFetch<FileObjectDto>(API_PATHS.file(id), { method: 'DELETE' });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['files'] });
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!file) {
      setFormError('Choose a file to upload');
      return;
    }
    if (file.size > FILE_MAX_BYTES) {
      setFormError(`File must be at most ${formatBytes(FILE_MAX_BYTES)}`);
      return;
    }
    uploadMutation.mutate(file);
  }

  function downloadUrl(id: string): string {
    const API_BASE =
      process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ||
      'http://localhost:3001';
    return `${API_BASE}${API_PATHS.fileContent(id)}`;
  }

  async function onDownload(id: string, filename: string) {
    const token = getAccessToken();
    const res = await fetch(downloadUrl(id), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      setFormError('Download failed');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (hasToken !== true || meQuery.isLoading || !meQuery.data) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 720, margin: '0 auto' }}>
        <p>Loading…</p>
      </main>
    );
  }

  if (!canRead) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 720, margin: '0 auto' }}>
        <h1>Files</h1>
        <p role="alert">You do not have permission to view files.</p>
        <Link href="/">Home</Link>
      </main>
    );
  }

  const files = filesQuery.data?.data ?? [];
  const meta = filesQuery.data?.meta;

  return (
    <main style={{ padding: '3rem 1.5rem', maxWidth: 720, margin: '0 auto' }}>
      <p style={{ letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.7 }}>
        OpsFlow
      </p>
      <h1 style={{ fontSize: '1.75rem', margin: '0.5rem 0 0.25rem' }}>Files</h1>
      <p style={{ marginBottom: '1.5rem' }}>
        <Link href="/">Home</Link>
      </p>

      {canWrite ? (
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>Upload</h2>
          <form onSubmit={onSubmit} style={{ display: 'grid', gap: '0.75rem' }}>
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            {formError ? (
              <p role="alert" style={{ color: '#8b1e1e', margin: 0 }}>
                {formError}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={uploadMutation.isPending}
              style={{ padding: '0.6rem 1rem', cursor: 'pointer', width: 'fit-content' }}
            >
              {uploadMutation.isPending ? 'Uploading…' : 'Upload'}
            </button>
          </form>
        </section>
      ) : null}

      {filesQuery.isLoading ? <p>Loading files…</p> : null}
      {filesQuery.isError ? (
        <p role="alert">Failed to load files.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {files.map((f) => (
            <li
              key={f.id}
              style={{
                padding: '0.85rem 0',
                borderBottom: '1px solid #ddd',
                display: 'grid',
                gap: 6,
              }}
            >
              <strong>{f.originalFilename}</strong>
              <span style={{ fontSize: '0.9rem', opacity: 0.8 }}>
                {f.contentType} · {formatBytes(f.sizeBytes)} ·{' '}
                {new Date(f.createdAt).toLocaleString()}
              </span>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => onDownload(f.id, f.originalFilename)}
                  style={{ cursor: 'pointer' }}
                >
                  Download
                </button>
                {canWrite ? (
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(f.id)}
                    disabled={deleteMutation.isPending}
                    style={{ cursor: 'pointer' }}
                  >
                    Delete
                  </button>
                ) : null}
              </div>
            </li>
          ))}
          {files.length === 0 && !filesQuery.isLoading ? (
            <li style={{ opacity: 0.75 }}>No files yet.</li>
          ) : null}
        </ul>
      )}

      {meta && meta.total > pageSize ? (
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </button>
          <span>
            Page {meta.page} · {meta.total} total
          </span>
          <button
            type="button"
            disabled={page * pageSize >= meta.total}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      ) : null}
    </main>
  );
}
