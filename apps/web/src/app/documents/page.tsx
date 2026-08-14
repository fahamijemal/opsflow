'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, DocumentDto } from '@opsflow/shared';
import { API_PATHS, DOCUMENT_LINK_ENTITY_TYPES, FILE_MAX_BYTES } from '@opsflow/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ApiError, apiFetch, apiFetchPaginated, apiUpload } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';
import { DocumentsTable } from './documents-table';

export default function DocumentsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [category, setCategory] = useState('');
  const [appliedCategory, setAppliedCategory] = useState('');
  const [q, setQ] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [linkType, setLinkType] = useState('');
  const [linkId, setLinkId] = useState('');
  const [appliedLinkType, setAppliedLinkType] = useState('');
  const [appliedLinkId, setAppliedLinkId] = useState('');
  const [title, setTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('');
  const [uploadLinkType, setUploadLinkType] = useState('');
  const [uploadLinkId, setUploadLinkId] = useState('');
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

  const canWrite =
    meQuery.data?.permissions.includes('documents:write') ?? false;
  const canRead =
    meQuery.data?.permissions.includes('documents:read') ?? false;

  const listQuery = useQuery({
    queryKey: [
      'documents',
      {
        page,
        pageSize,
        category: appliedCategory,
        linkedEntityType: appliedLinkType,
        linkedEntityId: appliedLinkId,
        q: appliedQ,
      },
    ],
    enabled: canRead,
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      });
      if (appliedCategory) {
        params.set('category', appliedCategory);
      }
      if (appliedQ) {
        params.set('q', appliedQ);
      }
      if (appliedLinkType && appliedLinkId) {
        params.set('linkedEntityType', appliedLinkType);
        params.set('linkedEntityId', appliedLinkId);
      }
      return apiFetchPaginated<DocumentDto>(
        `${API_PATHS.documents}?${params.toString()}`,
      );
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!file) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Choose a file to upload');
      }
      if (file.size > FILE_MAX_BYTES) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          `File must be at most ${FILE_MAX_BYTES} bytes`,
        );
      }
      const type = uploadLinkType.trim();
      const id = uploadLinkId.trim();
      if ((type && !id) || (!type && id)) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'linkedEntityType and linkedEntityId must be provided together',
        );
      }
      const body = new FormData();
      body.append('file', file);
      body.append('title', title);
      body.append('category', uploadCategory);
      if (type && id) {
        body.append('linkedEntityType', type);
        body.append('linkedEntityId', id);
      }
      return apiUpload<DocumentDto>(API_PATHS.documents, body);
    },
    onSuccess: async () => {
      setTitle('');
      setUploadCategory('');
      setUploadLinkType('');
      setUploadLinkId('');
      setFile(null);
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        return;
      }
      setFormError('Failed to upload document');
    },
  });

  function onFilter(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setAppliedCategory(category.trim());
    setAppliedQ(q.trim());
    setAppliedLinkType(linkType.trim());
    setAppliedLinkId(linkId.trim());
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    uploadMutation.mutate();
  }

  if (hasToken !== true || meQuery.isLoading || !meQuery.data) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 880, margin: '0 auto' }}>
        <p>Loading…</p>
      </main>
    );
  }

  if (!canRead) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 880, margin: '0 auto' }}>
        <h1>Documents</h1>
        <p role="alert">You do not have permission to view documents.</p>
        <Link href="/">Home</Link>
      </main>
    );
  }

  const rows = listQuery.data?.data ?? [];
  const meta = listQuery.data?.meta;

  return (
    <main style={{ padding: '3rem 1.5rem', maxWidth: 880, margin: '0 auto' }}>
      <p style={{ letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.7 }}>
        OpsFlow
      </p>
      <h1 style={{ fontSize: '1.75rem', margin: '0.5rem 0 0.25rem' }}>
        Documents
      </h1>
      <p style={{ marginBottom: '1.5rem' }}>
        <Link href="/">Home</Link>
      </p>

      {canWrite ? (
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>
            Upload
          </h2>
          <form onSubmit={onSubmit} style={{ display: 'grid', gap: '0.75rem' }}>
            <label>
              Title
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              />
            </label>
            <label>
              Category
              <input
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
                required
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              />
            </label>
            <label>
              File
              <input
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                style={{ display: 'block', marginTop: 4 }}
              />
            </label>
            <label>
              Linked entity type (optional)
              <select
                value={uploadLinkType}
                onChange={(e) => setUploadLinkType(e.target.value)}
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              >
                <option value="">None</option>
                {DOCUMENT_LINK_ENTITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Linked entity id (optional)
              <input
                value={uploadLinkId}
                onChange={(e) => setUploadLinkId(e.target.value)}
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              />
            </label>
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
              {uploadMutation.isPending ? 'Uploading…' : 'Upload document'}
            </button>
          </form>
        </section>
      ) : null}

      <section>
        <form
          onSubmit={onFilter}
          style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'end' }}
        >
          <label>
            Search title or category
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ display: 'block', marginTop: 4 }}
            />
          </label>
          <label>
            Filter by category
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{ display: 'block', marginTop: 4 }}
            />
          </label>
          <label>
            Linked type
            <select
              value={linkType}
              onChange={(e) => setLinkType(e.target.value)}
              style={{ display: 'block', marginTop: 4 }}
            >
              <option value="">Any</option>
              {DOCUMENT_LINK_ENTITY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label>
            Linked id
            <input
              value={linkId}
              onChange={(e) => setLinkId(e.target.value)}
              style={{ display: 'block', marginTop: 4 }}
            />
          </label>
          <button type="submit" style={{ alignSelf: 'end', cursor: 'pointer' }}>
            Apply
          </button>
        </form>

        {listQuery.isLoading ? <p>Loading documents…</p> : null}
        {listQuery.isError ? (
          <p role="alert">Failed to load documents.</p>
        ) : rows.length === 0 && !listQuery.isLoading ? (
          <p>No documents match.</p>
        ) : !listQuery.isLoading ? (
          <DocumentsTable rows={rows} />
        ) : null}
      </section>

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
