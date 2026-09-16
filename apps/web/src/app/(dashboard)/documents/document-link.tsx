import type { DocumentLinkEntityType } from '@opsflow/shared';
import Link from 'next/link';
import React, { type ReactNode } from 'react';

export function documentEntityHref(
  type: string | null,
  id: string | null,
): string | null {
  if (!type || !id) return null;
  if (type === 'Property') return `/properties/${id}`;
  if (type === 'Client') return `/clients/${id}`;
  if (type === 'WorkflowInstance') return `/workflows/instances/${id}`;
  if (type === 'ServiceRequest') return `/service-requests/${id}`;
  return null;
}

export function formatDocumentLink(
  type: string | null,
  id: string | null,
  label?: string | null,
): string {
  if (!type || !id) return '—';
  if (label) return label;
  return `${type} · ${id}`;
}

export function DocumentLinkCell({
  type,
  id,
  label,
}: {
  type: DocumentLinkEntityType | string | null;
  id: string | null;
  label?: string | null;
}): ReactNode {
  const text = formatDocumentLink(type, id, label);
  const href = documentEntityHref(type, id);
  if (!href) return text;
  return (
    <Link
      href={href}
      className="text-opsflow-sidebar-accent hover:underline"
    >
      {text}
    </Link>
  );
}

export function documentsUploadHref(opts: {
  linkedEntityType: DocumentLinkEntityType;
  linkedEntityId: string;
}): string {
  const params = new URLSearchParams({
    upload: '1',
    linkedEntityType: opts.linkedEntityType,
    linkedEntityId: opts.linkedEntityId,
  });
  return `/documents?${params.toString()}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
