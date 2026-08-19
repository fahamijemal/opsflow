'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthUserDto,
  ClientDto,
  DocumentDto,
  PropertyDto,
  WorkflowInstanceDto,
  WorkflowTemplateDto,
} from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  DataTableShell,
  dataTableCellClassName,
  dataTableClassName,
  dataTableHeadClassName,
} from '@/components/ui/DataTable';

const DEFAULT_STAGES = [
  {
    key: 'submit',
    name: 'Submitted',
    assigneeType: 'role' as const,
    assigneeRole: 'staff' as const,
    assigneeUserId: null,
  },
  {
    key: 'manager_review',
    name: 'Manager Review',
    assigneeType: 'role' as const,
    assigneeRole: 'manager' as const,
    assigneeUserId: null,
  },
  {
    key: 'approved_gate',
    name: 'Final approval',
    assigneeType: 'role' as const,
    assigneeRole: 'admin' as const,
    assigneeUserId: null,
  },
];

export default function WorkflowsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [templateName, setTemplateName] = useState('Standard approval');
  const [templateId, setTemplateId] = useState('');
  const [linkType, setLinkType] = useState<'Property' | 'Client' | 'Document'>(
    'Property',
  );
  const [linkId, setLinkId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showStart, setShowStart] = useState(false);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canRead = meQuery.data?.permissions.includes('workflows:read') ?? false;
  const canTpl =
    meQuery.data?.permissions.includes('workflows:templates:write') ?? false;
  const canStart =
    meQuery.data?.permissions.includes('workflows:instances:write') ?? false;

  const templatesQuery = useQuery({
    queryKey: ['workflow-templates'],
    enabled: canRead,
    queryFn: () =>
      apiFetchPaginated<WorkflowTemplateDto>(
        `${API_PATHS.workflowTemplates}?page=1&pageSize=50`,
      ),
  });

  const instancesQuery = useQuery({
    queryKey: ['workflow-instances'],
    enabled: canRead,
    queryFn: () =>
      apiFetchPaginated<WorkflowInstanceDto>(
        `${API_PATHS.workflowInstances}?page=1&pageSize=50`,
      ),
  });

  const propertiesQuery = useQuery({
    queryKey: ['properties', { page: 1 }],
    enabled: canStart && showStart,
    queryFn: () =>
      apiFetchPaginated<PropertyDto>(
        `${API_PATHS.properties}?page=1&pageSize=50`,
      ),
  });
  const clientsQuery = useQuery({
    queryKey: ['clients', { page: 1 }],
    enabled: canStart && showStart,
    queryFn: () =>
      apiFetchPaginated<ClientDto>(`${API_PATHS.clients}?page=1&pageSize=50`),
  });
  const documentsQuery = useQuery({
    queryKey: ['documents', { page: 1 }],
    enabled: canStart && showStart,
    queryFn: () =>
      apiFetchPaginated<DocumentDto>(
        `${API_PATHS.documents}?page=1&pageSize=50`,
      ),
  });

  const createTpl = useMutation({
    mutationFn: () =>
      apiFetch<WorkflowTemplateDto>(API_PATHS.workflowTemplates, {
        method: 'POST',
        body: JSON.stringify({ name: templateName, stages: DEFAULT_STAGES }),
      }),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['workflow-templates'] });
    },
    onError: (err: unknown) => {
      setError(err instanceof ApiError ? err.message : 'Failed to create template');
    },
  });

  const startInst = useMutation({
    mutationFn: () =>
      apiFetch<WorkflowInstanceDto>(API_PATHS.workflowInstances, {
        method: 'POST',
        body: JSON.stringify({
          templateId,
          linkedEntityType: linkType,
          linkedEntityId: linkId,
        }),
      }),
    onSuccess: async (data) => {
      setError(null);
      setShowStart(false);
      await queryClient.invalidateQueries({ queryKey: ['workflow-instances'] });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      router.push(`/workflows/instances/${data.id}`);
    },
    onError: (err: unknown) => {
      setError(err instanceof ApiError ? err.message : 'Failed to start workflow');
    },
  });

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Workflows" />
        <p role="alert" className="text-opsflow-danger">
          No permission to view workflows.
        </p>
      </div>
    );
  }

  const templates = templatesQuery.data?.data ?? [];
  const instances = instancesQuery.data?.data ?? [];
  const linkOptions =
    linkType === 'Property'
      ? (propertiesQuery.data?.data ?? []).map((p) => ({
          id: p.id,
          label: p.name,
        }))
      : linkType === 'Client'
        ? (clientsQuery.data?.data ?? []).map((c) => ({
            id: c.id,
            label: c.name,
          }))
        : (documentsQuery.data?.data ?? []).map((d) => ({
            id: d.id,
            label: d.title,
          }));

  return (
    <div>
      <PageHeader
        title="Workflows"
        actions={
          canStart ? (
            <button
              type="button"
              className="opsflow-btn-gold"
              onClick={() => setShowStart(true)}
            >
              + Start workflow
            </button>
          ) : null
        }
      />

      {error ? (
        <p role="alert" className="mb-4 text-sm text-opsflow-danger">
          {error}
        </p>
      ) : null}

      {showStart && canStart ? (
        <section className="opsflow-card mb-6">
          <h2 className="mb-4 text-base font-semibold">Start instance</h2>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              startInst.mutate();
            }}
            className="grid max-w-xl gap-3"
          >
            <label className="grid gap-1 text-sm font-medium">
              Template
              <select
                className="opsflow-input"
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
                required
              >
                <option value="">Select…</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Linked entity type
              <select
                className="opsflow-input"
                value={linkType}
                onChange={(e) => {
                  setLinkType(e.target.value as typeof linkType);
                  setLinkId('');
                }
                }
              >
                <option value="Property">Property</option>
                <option value="Client">Client</option>
                <option value="Document">Document</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Linked entity
              <select
                className="opsflow-input"
                value={linkId}
                onChange={(e) => setLinkId(e.target.value)}
                required
              >
                <option value="">Select…</option>
                {linkOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={startInst.isPending}
                className="opsflow-btn-primary"
              >
                {startInst.isPending ? 'Starting…' : 'Start workflow'}
              </button>
              <button
                type="button"
                className="text-sm text-opsflow-text-secondary hover:underline"
                onClick={() => setShowStart(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {canTpl ? (
        <section className="opsflow-card mb-6">
          <h2 className="mb-3 text-base font-semibold">New template</h2>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              createTpl.mutate();
            }}
            className="flex flex-wrap gap-3"
          >
            <input
              className="opsflow-input max-w-xs"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              required
            />
            <button
              type="submit"
              disabled={createTpl.isPending}
              className="opsflow-btn-primary"
            >
              {createTpl.isPending ? 'Creating…' : 'Create standard template'}
            </button>
          </form>
          <p className="mt-2 text-xs text-opsflow-text-muted">
            Stages: Staff → Manager → Admin
          </p>
        </section>
      ) : null}

      <section className="mb-8">
        <h2 className="mb-3 text-base font-semibold">Instances</h2>
        {instances.length === 0 ? (
          <p className="text-opsflow-text-secondary">No instances yet.</p>
        ) : (
          <DataTableShell>
            <table className={dataTableClassName}>
              <thead>
                <tr>
                  <th className={dataTableHeadClassName}>Template</th>
                  <th className={dataTableHeadClassName}>Linked Entity</th>
                  <th className={dataTableHeadClassName}>Current Stage</th>
                  <th className={dataTableHeadClassName}>Status</th>
                </tr>
              </thead>
              <tbody>
                {instances.map((i) => (
                  <tr key={i.id} className="hover:bg-opsflow-page-bg/80">
                    <td className={dataTableCellClassName}>
                      <Link
                        href={`/workflows/instances/${i.id}`}
                        className="font-medium hover:text-opsflow-sidebar-accent"
                      >
                        {i.templateName}
                      </Link>
                    </td>
                    <td className={dataTableCellClassName}>{i.linkedEntityType}</td>
                    <td className={dataTableCellClassName}>{i.currentStage}</td>
                    <td className={dataTableCellClassName}>
                      <StatusBadge status={i.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableShell>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-base font-semibold">Templates</h2>
        {templates.length === 0 ? (
          <p className="text-opsflow-text-secondary">No templates yet.</p>
        ) : (
          <ul className="opsflow-card m-0 list-none space-y-2 p-4">
            {templates.map((t) => (
              <li
                key={t.id}
                className="flex justify-between border-b border-opsflow-border py-2 text-sm last:border-0"
              >
                <span className="font-medium">{t.name}</span>
                <span className="text-opsflow-text-muted">
                  {t.stages.length} stages
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
