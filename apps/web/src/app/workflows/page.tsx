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
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiFetch, apiFetchPaginated } from '@/lib/api';
import { clearAccessToken, getAccessToken } from '@/lib/auth-token';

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
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [templateName, setTemplateName] = useState('Standard approval');
  const [templateId, setTemplateId] = useState('');
  const [linkType, setLinkType] = useState<'Property' | 'Client' | 'Document'>(
    'Property',
  );
  const [linkId, setLinkId] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setHasToken(!!getAccessToken());
  }, []);

  useEffect(() => {
    if (hasToken === false) router.replace('/login');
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
    enabled: canStart,
    queryFn: () =>
      apiFetchPaginated<PropertyDto>(
        `${API_PATHS.properties}?page=1&pageSize=50`,
      ),
  });
  const clientsQuery = useQuery({
    queryKey: ['clients', { page: 1 }],
    enabled: canStart,
    queryFn: () =>
      apiFetchPaginated<ClientDto>(`${API_PATHS.clients}?page=1&pageSize=50`),
  });
  const documentsQuery = useQuery({
    queryKey: ['documents', { page: 1 }],
    enabled: canStart,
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
      await queryClient.invalidateQueries({ queryKey: ['workflow-instances'] });
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      router.push(`/workflows/instances/${data.id}`);
    },
    onError: (err: unknown) => {
      setError(err instanceof ApiError ? err.message : 'Failed to start workflow');
    },
  });

  function onCreateTpl(e: FormEvent) {
    e.preventDefault();
    createTpl.mutate();
  }

  function onStart(e: FormEvent) {
    e.preventDefault();
    startInst.mutate();
  }

  if (hasToken !== true || meQuery.isLoading || !meQuery.data) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 920, margin: '0 auto' }}>
        <p>Loading…</p>
      </main>
    );
  }

  if (!canRead) {
    return (
      <main style={{ padding: '3rem 1.5rem', maxWidth: 920, margin: '0 auto' }}>
        <p role="alert">No permission to view workflows.</p>
        <Link href="/">Home</Link>
      </main>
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
    <main style={{ padding: '3rem 1.5rem', maxWidth: 920, margin: '0 auto' }}>
      <p>
        <Link href="/">← Home</Link>
      </p>
      <h1 style={{ fontSize: '1.75rem' }}>Workflows</h1>
      {error ? (
        <p role="alert" style={{ color: '#8b1e1e' }}>
          {error}
        </p>
      ) : null}

      {canTpl ? (
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.2rem' }}>New template</h2>
          <form
            onSubmit={onCreateTpl}
            style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}
          >
            <input
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              required
              style={{ minWidth: 220 }}
            />
            <button type="submit" disabled={createTpl.isPending}>
              {createTpl.isPending ? 'Creating…' : 'Create standard template'}
            </button>
          </form>
          <p style={{ opacity: 0.7, fontSize: '0.9rem' }}>
            Stages: Staff → Manager → Admin
          </p>
        </section>
      ) : null}

      {canStart ? (
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.2rem' }}>Start instance</h2>
          <form
            onSubmit={onStart}
            style={{ display: 'grid', gap: '0.75rem', maxWidth: 480 }}
          >
            <label>
              Template
              <select
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
                required
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              >
                <option value="">Select…</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Linked entity type
              <select
                value={linkType}
                onChange={(e) => {
                  setLinkType(e.target.value as typeof linkType);
                  setLinkId('');
                }}
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              >
                <option value="Property">Property</option>
                <option value="Client">Client</option>
                <option value="Document">Document</option>
              </select>
            </label>
            <label>
              Linked entity
              <select
                value={linkId}
                onChange={(e) => setLinkId(e.target.value)}
                required
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              >
                <option value="">Select…</option>
                {linkOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" disabled={startInst.isPending}>
              {startInst.isPending ? 'Starting…' : 'Start workflow'}
            </button>
          </form>
        </section>
      ) : null}

      <section style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.2rem' }}>Templates</h2>
        {templates.length === 0 ? <p>No templates yet.</p> : null}
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {templates.map((t) => (
            <li key={t.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid #eee' }}>
              <strong>{t.name}</strong> · {t.stages.length} stages
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 style={{ fontSize: '1.2rem' }}>Instances</h2>
        {instances.length === 0 ? <p>No instances yet.</p> : null}
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {instances.map((i) => (
            <li key={i.id} style={{ padding: '0.65rem 0', borderBottom: '1px solid #eee' }}>
              <Link href={`/workflows/instances/${i.id}`}>
                {i.templateName}
              </Link>{' '}
              · {i.status} · stage {i.currentStage} · {i.linkedEntityType}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
