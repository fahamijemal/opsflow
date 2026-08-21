'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthUserDto,
  ExecutiveFlagDto,
  ExecutiveNoteDto,
  ExecutiveSummaryDto,
} from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { KpiCard } from '@/components/ui/KpiCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';

function FlagNotes({
  flag,
  canWrite,
}: {
  flag: ExecutiveFlagDto;
  canWrite: boolean;
}) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const notesQuery = useQuery({
    queryKey: [
      'executive',
      'notes',
      flag.linkedEntityType,
      flag.linkedEntityId,
    ],
    queryFn: () =>
      apiFetch<ExecutiveNoteDto[]>(
        API_PATHS.executiveNotesForEntity(
          flag.linkedEntityType,
          flag.linkedEntityId,
        ),
      ),
  });

  const createMutation = useMutation({
    mutationFn: (body: string) =>
      apiFetch<ExecutiveNoteDto>(API_PATHS.executiveNotes, {
        method: 'POST',
        body: JSON.stringify({
          linkedEntityType: flag.linkedEntityType,
          linkedEntityId: flag.linkedEntityId,
          note: body,
        }),
      }),
    onSuccess: () => {
      setNote('');
      setError(null);
      void queryClient.invalidateQueries({
        queryKey: [
          'executive',
          'notes',
          flag.linkedEntityType,
          flag.linkedEntityId,
        ],
      });
    },
    onError: () => {
      setError('Failed to save note.');
    },
  });

  return (
    <div className="mt-4 border-t border-opsflow-border pt-4">
      {notesQuery.isLoading ? (
        <p className="m-0 text-sm text-opsflow-text-secondary">Loading notes…</p>
      ) : null}
      {notesQuery.data?.length ? (
        <ul className="mb-3 list-none space-y-2 p-0">
          {notesQuery.data.map((entry) => (
            <li key={entry.id} className="text-sm">
              <strong className="text-opsflow-text-primary">
                {entry.authorName}
              </strong>{' '}
              <span className="text-xs text-opsflow-text-muted">
                {new Date(entry.createdAt).toLocaleString()}
              </span>
              <div className="text-opsflow-text-secondary">{entry.note}</div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-3 text-sm text-opsflow-text-muted">No notes yet.</p>
      )}
      {canWrite ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!note.trim()) return;
            createMutation.mutate(note.trim());
          }}
          className="grid gap-2"
        >
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Log a decision on the selected item…"
            className="opsflow-input"
          />
          <div>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="opsflow-btn-primary"
            >
              {createMutation.isPending ? 'Saving…' : 'Save Note'}
            </button>
          </div>
          {error ? (
            <p role="alert" className="m-0 text-sm text-opsflow-danger">
              {error}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}

export default function ExecutivePage() {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canRead =
    meQuery.data?.permissions.includes('executive:read') ?? false;
  const canWrite =
    meQuery.data?.permissions.includes('executive:write') ?? false;

  const summaryQuery = useQuery({
    queryKey: ['executive', 'summary'],
    enabled: canRead,
    queryFn: () => apiFetch<ExecutiveSummaryDto>(API_PATHS.executiveSummary),
  });

  const flagsQuery = useQuery({
    queryKey: ['executive', 'flags'],
    enabled: canRead,
    queryFn: () => apiFetch<ExecutiveFlagDto[]>(API_PATHS.executiveFlags),
  });

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Executive Summary" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view the executive summary.
        </p>
      </div>
    );
  }

  const summary = summaryQuery.data;
  const flags = flagsQuery.data ?? [];
  const selected = flags.find(
    (f) => `${f.flagType}-${f.linkedEntityId}` === selectedKey,
  );

  const completionPct =
    summary && summary.workflows.open + summary.flagged.total > 0
      ? Math.round(
          (1 -
            summary.flagged.total /
              Math.max(summary.workflows.open + summary.flagged.total, 1)) *
            100,
        )
      : summary
        ? 100
        : '—';

  return (
    <div>
      <PageHeader
        title="Executive Summary"
        subtitle="High-level overview of operational metrics and flagged items."
      />

      {summaryQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading summary…</p>
      ) : null}
      {summaryQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load executive summary.
        </p>
      ) : null}

      {summary ? (
        <>
          <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Properties" value={summary.properties.total} />
            <KpiCard label="Active clients" value={summary.clients.active} />
            <KpiCard label="Open workflows" value={summary.workflows.open} />
            <KpiCard label="Completion rate (%)" value={completionPct} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="opsflow-card">
              <h2 className="mb-4 text-base font-semibold">Flagged Items</h2>
              {flagsQuery.isLoading ? (
                <p className="text-opsflow-text-secondary">Loading flags…</p>
              ) : null}
              {flagsQuery.isError ? (
                <p role="alert" className="text-opsflow-danger">
                  Failed to load flagged items.
                </p>
              ) : null}
              {flags.length === 0 && !flagsQuery.isLoading ? (
                <p className="text-opsflow-text-muted">
                  No items require executive attention.
                </p>
              ) : null}
              <ul className="m-0 list-none space-y-2 p-0">
                {flags.map((flag) => {
                  const key = `${flag.flagType}-${flag.linkedEntityId}`;
                  const active = selectedKey === key;
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => setSelectedKey(key)}
                        className={`w-full rounded-card border px-4 py-3 text-left transition ${
                          active
                            ? 'border-opsflow-sidebar-accent bg-opsflow-sidebar-accent/10'
                            : 'border-opsflow-border hover:bg-opsflow-page-bg'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-opsflow-text-primary">
                            {flag.title}
                          </span>
                          <StatusBadge status="Attention" />
                        </div>
                        <p className="mt-1 text-sm text-opsflow-text-secondary">
                          {flag.detail}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="opsflow-card">
              <h2 className="mb-4 text-base font-semibold">Add a Note</h2>
              {!selected ? (
                <p className="text-sm text-opsflow-text-muted">
                  Select a flagged item to log a decision.
                </p>
              ) : (
                <>
                  <p className="mb-2 text-sm font-medium text-opsflow-text-primary">
                    {selected.title}
                  </p>
                  <FlagNotes flag={selected} canWrite={canWrite} />
                </>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
