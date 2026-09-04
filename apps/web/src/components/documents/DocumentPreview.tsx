'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { apiFetchBlob } from '@/lib/api';

function isPreviewable(contentType: string): 'pdf' | 'image' | null {
  const type = contentType.split(';')[0]?.trim().toLowerCase() ?? '';
  if (type === 'application/pdf') return 'pdf';
  if (type.startsWith('image/')) return 'image';
  return null;
}

type Props = {
  documentId: string;
  fileUrl: string;
  contentType: string | null | undefined;
  title: string;
};

export function DocumentPreview({
  documentId,
  fileUrl,
  contentType,
  title,
}: Props) {
  const kind = isPreviewable(contentType ?? '');
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  const blobQuery = useQuery({
    queryKey: ['documents', documentId, 'preview-blob', fileUrl],
    enabled: !!kind,
    queryFn: () => apiFetchBlob(fileUrl, title || 'document'),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!blobQuery.data) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(blobQuery.data.blob);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blobQuery.data]);

  if (!kind) {
    return (
      <section className="opsflow-card mb-6">
        <h2 className="mb-2 text-base font-semibold">Preview</h2>
        <p className="text-sm text-opsflow-text-secondary">
          Preview not available for this file type. Use Download to open the
          file.
        </p>
      </section>
    );
  }

  return (
    <section className="opsflow-card mb-6">
      <h2 className="mb-3 text-base font-semibold">Preview</h2>
      {blobQuery.isLoading ? (
        <p className="text-sm text-opsflow-text-secondary">Loading preview…</p>
      ) : null}
      {blobQuery.isError ? (
        <p role="alert" className="text-sm text-opsflow-danger">
          Failed to load preview.
        </p>
      ) : null}
      {objectUrl && kind === 'pdf' ? (
        <iframe
          title={`Preview: ${title}`}
          src={objectUrl}
          className="h-[min(70vh,640px)] w-full rounded-md border border-opsflow-border bg-white"
        />
      ) : null}
      {objectUrl && kind === 'image' ? (
        <img
          src={objectUrl}
          alt={title}
          className="max-h-[min(70vh,640px)] w-full rounded-md border border-opsflow-border object-contain bg-opsflow-page-bg"
        />
      ) : null}
    </section>
  );
}
