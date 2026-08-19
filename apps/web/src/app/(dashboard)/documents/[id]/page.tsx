'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, DocumentDto } from '@opsflow/shared';
import { formatDocumentLink } from '../document-link';
import { API_PATHS, FILE_MAX_BYTES } from '@opsflow/shared';
import { useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ApiError, apiDownload, apiFetch, apiUpload } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { DocumentVersionsTable } from '../document-versions';
import { CommentThread } from '@/components/comment-thread';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function DocumentDetailPage() {
  const params = useParams<{ id: string }>();
  const documentId = params.id;
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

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
      setShowUpload(false);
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

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Document" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view documents.
        </p>
        <Link
          href="/documents"
          className="mt-3 inline-block text-sm text-opsflow-sidebar-accent hover:underline"
        >
          Back to documents
        </Link>
      </div>
    );
  }

  if (detailQuery.isLoading) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (detailQuery.isError || !detailQuery.data) {
    const notFound =
      detailQuery.error instanceof ApiError &&
      detailQuery.error.code === 'DOCUMENT_NOT_FOUND';
    return (
      <div>
        <PageHeader title="Document" />
        <p role="alert" className="text-opsflow-danger">
          {notFound ? 'Document not found.' : 'Failed to load document.'}
        </p>
        <Link
          href="/documents"
          className="mt-3 inline-block text-sm text-opsflow-sidebar-accent hover:underline"
        >
          Back to documents
        </Link>
      </div>
    );
  }

  const doc = detailQuery.data;
  const versions = doc.versions ?? [];
  const linked = formatDocumentLink(doc.linkedEntityType, doc.linkedEntityId);

  return (
    <div>
      <Breadcrumb
        items={[
          { label: 'Documents', href: '/documents' },
          { label: doc.title },
        ]}
      />
      <PageHeader
        title={doc.title}
        subtitle={`Uploaded by: ${doc.uploadedBy}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="opsflow-btn-primary"
              onClick={async () => {
                try {
                  await apiDownload(doc.fileUrl, doc.title || 'document');
                } catch (err) {
                  setFormError(
                    err instanceof ApiError ? err.message : 'Download failed',
                  );
                }
              }}
            >
              Download
            </button>
            {canWrite ? (
              <button
                type="button"
                className="opsflow-btn-gold"
                onClick={() => setShowUpload(true)}
              >
                Upload new version
              </button>
            ) : null}
          </div>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
        <StatusBadge status={doc.category} />
        <span className="rounded-full border border-opsflow-border bg-opsflow-surface px-2.5 py-0.5 text-xs text-opsflow-text-secondary">
          Linked: {linked}
        </span>
        <span className="text-opsflow-text-muted">Version {doc.version}</span>
      </div>

      {formError && !showUpload ? (
        <p role="alert" className="mb-4 text-sm text-opsflow-danger">
          {formError}
        </p>
      ) : null}

      {showUpload && canWrite ? (
        <section className="opsflow-card mb-6">
          <h2 className="mb-4 text-base font-semibold">Upload new version</h2>
          <form onSubmit={onSubmit} className="grid max-w-xl gap-3">
            <label className="grid gap-1 text-sm font-medium">
              File
              <input
                type="file"
                className="text-sm"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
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
                {uploadMutation.isPending ? 'Uploading…' : 'Upload version'}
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

      <section className="mb-8">
        <h2 className="mb-3 text-base font-semibold">Version history</h2>
        {versions.length === 0 ? (
          <p className="text-opsflow-text-secondary">No versions yet.</p>
        ) : (
          <DocumentVersionsTable
            rows={versions}
            currentVersion={doc.version}
          />
        )}
      </section>

      <section className="opsflow-card">
        <CommentThread
          entityType="Document"
          entityId={documentId}
          canRead={canReadComments}
          canWrite={canWriteComments}
          enabled={!!doc}
          currentUserId={meQuery.data?.id}
        />
      </section>
    </div>
  );
}
