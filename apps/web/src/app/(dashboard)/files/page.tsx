'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, FileObjectDto } from '@opsflow/shared';
import { API_PATHS, FILE_MAX_BYTES } from '@opsflow/shared';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { PageHeader } from '@/components/ui/PageHeader';
import { TablePaginationBar } from '@/components/ui/TablePagination';

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FilesPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canWrite = meQuery.data?.permissions.includes('files:write') ?? false;
  const canRead = meQuery.data?.permissions.includes('files:read') ?? false;

  const filesQuery = useQuery({
    queryKey: ['files', { page, pageSize }],
    enabled: !!meQuery.data && canRead,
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
      setShowUpload(false);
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

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Files" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view files.
        </p>
      </div>
    );
  }

  const files = filesQuery.data?.data ?? [];
  const meta = filesQuery.data?.meta;

  return (
    <div>
      <PageHeader
        title="Files"
        subtitle="Raw file objects stored by the platform."
        actions={
          canWrite ? (
            <button
              type="button"
              className="opsflow-btn-gold"
              onClick={() => setShowUpload(true)}
            >
              + Upload
            </button>
          ) : null
        }
      />

      {showUpload && canWrite ? (
        <section className="opsflow-card mb-6">
          <h2 className="mb-4 text-base font-semibold">Upload</h2>
          <form onSubmit={onSubmit} className="grid max-w-xl gap-3">
            <input
              type="file"
              className="text-sm"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            {formError ? (
              <p role="alert" className="m-0 text-sm text-opsflow-danger">
                {formError}
              </p>
            ) : null}
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={uploadMutation.isPending}
                className="opsflow-btn-primary"
              >
                {uploadMutation.isPending ? 'Uploading…' : 'Upload'}
              </button>
              <button
                type="button"
                className="text-sm text-opsflow-text-secondary hover:underline"
                onClick={() => {
                  setShowUpload(false);
                  setFormError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {formError && !showUpload ? (
        <p role="alert" className="mb-4 text-sm text-opsflow-danger">
          {formError}
        </p>
      ) : null}

      {filesQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading files…</p>
      ) : null}
      {filesQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load files.
        </p>
      ) : (
        <ul className="opsflow-card m-0 list-none space-y-0 p-0 px-6 py-2">
          {files.map((f) => (
            <li
              key={f.id}
              className="flex flex-wrap items-start justify-between gap-3 border-b border-opsflow-border py-3 last:border-0"
            >
              <div>
                <div className="font-medium">{f.originalFilename}</div>
                <div className="mt-1 text-sm text-opsflow-text-secondary">
                  {f.contentType} · {formatBytes(f.sizeBytes)} ·{' '}
                  {new Date(f.createdAt).toLocaleString()}
                </div>
              </div>
              <div className="flex gap-3 text-sm">
                <button
                  type="button"
                  className="text-opsflow-sidebar-accent hover:underline"
                  onClick={() => onDownload(f.id, f.originalFilename)}
                >
                  Download
                </button>
                {canWrite ? (
                  <button
                    type="button"
                    className="text-opsflow-danger hover:underline disabled:opacity-50"
                    onClick={() => deleteMutation.mutate(f.id)}
                    disabled={deleteMutation.isPending}
                  >
                    Delete
                  </button>
                ) : null}
              </div>
            </li>
          ))}
          {files.length === 0 && !filesQuery.isLoading ? (
            <li className="py-4 text-sm text-opsflow-text-muted">
              No files yet.
            </li>
          ) : null}
        </ul>
      )}

      {meta ? (
        <TablePaginationBar
          page={page}
          pageSize={pageSize}
          total={meta.total}
          rowCount={files.length}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}
