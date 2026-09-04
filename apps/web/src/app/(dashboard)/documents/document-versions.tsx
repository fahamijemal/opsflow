'use client';

import React, { useState } from 'react';
import type { DocumentVersionDto } from '@opsflow/shared';
import { ApiError, apiDownload } from '@/lib/api';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatBytes } from './document-link';

export function DocumentVersionsTable({
  rows,
  currentVersion,
}: {
  rows: DocumentVersionDto[];
  currentVersion?: number;
}) {
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="opsflow-card">
      {error ? (
        <p role="alert" className="mb-3 text-sm text-opsflow-danger">
          {error}
        </p>
      ) : null}
      <ol className="m-0 list-none space-y-0 p-0">
        {rows.map((row) => {
          const isCurrent =
            currentVersion !== undefined && row.versionNumber === currentVersion;
          return (
            <li
              key={row.id}
              className="flex gap-3 border-b border-opsflow-border py-4 last:border-0"
            >
              <div
                className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-opsflow-page-bg text-xs font-semibold text-opsflow-text-secondary"
                aria-hidden
              >
                v{row.versionNumber}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">
                    {`Version ${row.versionNumber}.0`}
                  </span>
                  {isCurrent ? <StatusBadge status="CURRENT" /> : null}
                </div>
                <div className="mt-1 text-sm text-opsflow-text-secondary">
                  {new Date(row.createdAt).toLocaleString()} ·{' '}
                  {formatBytes(row.sizeBytes)}
                  {row.originalFilename ? ` · ${row.originalFilename}` : ''}
                </div>
                <div className="mt-1 text-sm text-opsflow-text-muted">
                  Uploaded by {row.uploadedByName || row.uploadedBy}
                </div>
                <button
                  type="button"
                  className="mt-2 text-sm text-opsflow-sidebar-accent hover:underline"
                  onClick={async () => {
                    setError(null);
                    try {
                      await apiDownload(
                        row.fileUrl,
                        row.originalFilename ||
                          `document-v${row.versionNumber}`,
                      );
                    } catch (err) {
                      setError(
                        err instanceof ApiError
                          ? err.message
                          : 'Download failed',
                      );
                    }
                  }}
                >
                  Download
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
