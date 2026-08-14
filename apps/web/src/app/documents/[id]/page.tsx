'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, DocumentDto } from '@opsflow/shared';
import { formatDocumentLink } from '../document-link';
import { API_PATHS, FILE_MAX_BYTES } from '@opsflow/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ApiError, apiDownload, apiFetch, apiUpload } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';
import { DocumentVersionsTable } from '../document-versions';
import { CommentThread } from '@/components/comment-thread';

export default function DocumentDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const documentId = params.id;
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState<boolean | null>(null);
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
  const canReadComments =
    meQuery.data?.permissions.includes('comments:read') ?? false;
  const canWriteComments =
    meQuery.data?.permissions.includes('comments:write') ?? false;

  const detailQuery = useQuery({
    queryKey: ['documents', documentId],
    enabled: canRead && !!documentId,
    queryFn: () => apiFetch<DocumentDto>(API_PATHS.document(documentId)),
    retry: false,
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
      const body = new FormData();
      body.append('file', file);
      return apiUpload<DocumentDto>(
        API_PATHS.documentVersions(documentId),
        body,
      );
    },
    onSuccess: async () => {
      setFile(null);
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        return;
      }
      setFormError('Failed to upload version');
    },
  });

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
        <h1>Document</h1>
        <p role="alert">You do not have permission to view documents.</p>
        <Link href="/documents">Back to documents</Link>
      </main>
    );
  }

  if (detailQuery.isLoading) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 880, margin: '0 auto' }}>
        <p>Loading…</p>
      </main>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    const notFound =
      detailQuery.error instanceof ApiError &&
      detailQuery.error.code === 'DOCUMENT_NOT_FOUND';
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 880, margin: '0 auto' }}>
        <h1>Document</h1>
        <p role="alert">
          {notFound ? 'Document not found.' : 'Failed to load document.'}
        </p>
        <Link href="/documents">Back to documents</Link>
      </main>
    );
  }

  const doc = detailQuery.data;
  const versions = doc.versions ?? [];

  return (
    <main style={{ padding: '3rem 1.5rem', maxWidth: 880, margin: '0 auto' }}>
      <p style={{ letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.7 }}>
        OpsFlow
      </p>
      <h1 style={{ fontSize: '1.75rem', margin: '0.5rem 0 0.25rem' }}>
        {doc.title}
      </h1>
      <p style={{ marginBottom: '1.5rem' }}>
        <Link href="/documents">Back to documents</Link>
      </p>
      <p>
        Category: {doc.category} · Current version: {doc.version}
      </p>
      <p>
        Linked:{' '}
        {formatDocumentLink(doc.linkedEntityType, doc.linkedEntityId)}
      </p>
      <p style={{ margin: '1rem 0' }}>
        <button
          type="button"
          onClick={async () => {
            try {
              await apiDownload(doc.fileUrl, doc.title || 'document');
            } catch (err) {
              setFormError(
                err instanceof ApiError ? err.message : 'Download failed',
              );
            }
          }}
          style={{ padding: '0.5rem 0.9rem', cursor: 'pointer' }}
        >
          Download current version
        </button>
      </p>

      {canWrite ? (
        <section style={{ margin: '2rem 0' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>
            Upload new version
          </h2>
          <form onSubmit={onSubmit} style={{ display: 'grid', gap: '0.75rem' }}>
            <label>
              File
              <input
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                style={{ display: 'block', marginTop: 4 }}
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
              {uploadMutation.isPending ? 'Uploading…' : 'Upload version'}
            </button>
          </form>
        </section>
      ) : null}

      <section>
        <h2 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>
          Version history
        </h2>
        <DocumentVersionsTable rows={versions} />
      </section>

      <CommentThread
        entityType="Document"
        entityId={documentId}
        canRead={canReadComments}
        canWrite={canWriteComments}
        enabled={!!doc}
        currentUserId={meQuery.data?.id}
      />
    </main>
  );
}
