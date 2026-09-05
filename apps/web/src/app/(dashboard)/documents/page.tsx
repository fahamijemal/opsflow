'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthUserDto,
  ClientDto,
  DocumentDto,
  PropertyDto,
  WorkflowInstanceDto,
} from '@opsflow/shared';
import {
  API_PATHS,
  DOCUMENT_CATEGORIES,
  DOCUMENT_LINK_ENTITY_TYPES,
  FILE_MAX_BYTES,
} from '@opsflow/shared';
import { Suspense, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { ApiError, apiFetch, apiFetchPaginated, apiUpload } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { FilterBar } from '@/components/ui/FilterBar';
import { PageHeader } from '@/components/ui/PageHeader';
import { TablePaginationFooter } from '@/components/ui/TablePagination';
import { DocumentsTable } from './documents-table';

function DocumentsPageInner() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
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
  const [uploadTags, setUploadTags] = useState('');
  const [uploadExpiresAt, setUploadExpiresAt] = useState('');
  const [uploadAlertDays, setUploadAlertDays] = useState('30');
  const [tagFilter, setTagFilter] = useState('');
  const [appliedTagFilter, setAppliedTagFilter] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [prefillReady, setPrefillReady] = useState(false);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canWrite =
    meQuery.data?.permissions.includes('documents:write') ?? false;
  const canRead =
    meQuery.data?.permissions.includes('documents:read') ?? false;
  const canReadProperties =
    meQuery.data?.permissions.includes('properties:read') ?? false;
  const canReadClients =
    meQuery.data?.permissions.includes('clients:read') ?? false;
  const canReadWorkflows =
    meQuery.data?.permissions.includes('workflows:read') ?? false;

  useEffect(() => {
    if (prefillReady) return;
    const upload = searchParams.get('upload') === '1';
    const type = searchParams.get('linkedEntityType')?.trim() ?? '';
    const id = searchParams.get('linkedEntityId')?.trim() ?? '';
    const cat = searchParams.get('category')?.trim() ?? '';
    if (type && id) {
      setUploadLinkType(type);
      setUploadLinkId(id);
      setLinkType(type);
      setLinkId(id);
      setAppliedLinkType(type);
      setAppliedLinkId(id);
    }
    if (cat) {
      setUploadCategory(cat);
      setCategory(cat);
      setAppliedCategory(cat);
    }
    if (upload && canWrite) {
      setShowUpload(true);
    }
    setPrefillReady(true);
  }, [searchParams, canWrite, prefillReady]);

  const propertiesQuery = useQuery({
    queryKey: ['properties', { page: 1, pageSize: 100 }],
    enabled: canRead && canReadProperties,
    queryFn: () =>
      apiFetchPaginated<PropertyDto>(
        `${API_PATHS.properties}?page=1&pageSize=100`,
      ),
  });

  const clientsQuery = useQuery({
    queryKey: ['clients', { page: 1, pageSize: 100 }],
    enabled: canRead && canReadClients,
    queryFn: () =>
      apiFetchPaginated<ClientDto>(`${API_PATHS.clients}?page=1&pageSize=100`),
  });

  const workflowsQuery = useQuery({
    queryKey: ['workflows', 'instances', { page: 1, pageSize: 50 }],
    enabled: canRead && canReadWorkflows,
    queryFn: () =>
      apiFetchPaginated<WorkflowInstanceDto>(
        `${API_PATHS.workflowInstances}?page=1&pageSize=50`,
      ),
  });

  const linkLabels = useMemo(() => {
    const labels: Record<string, string> = {};
    for (const p of propertiesQuery.data?.data ?? []) {
      labels[`Property:${p.id}`] = p.name;
    }
    for (const c of clientsQuery.data?.data ?? []) {
      labels[`Client:${c.id}`] = c.name;
    }
    for (const w of workflowsQuery.data?.data ?? []) {
      labels[`WorkflowInstance:${w.id}`] = w.templateName || w.id;
    }
    return labels;
  }, [propertiesQuery.data, clientsQuery.data, workflowsQuery.data]);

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
      if (appliedCategory) params.set('category', appliedCategory);
      if (appliedQ) params.set('q', appliedQ);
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
      if (uploadTags.trim()) {
        body.append('tags', uploadTags.trim());
      }
      if (uploadExpiresAt) {
        body.append('expiresAt', uploadExpiresAt);
        body.append('alertDaysBefore', uploadAlertDays);
      }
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
      setUploadTags('');
      setUploadExpiresAt('');
      setUploadAlertDays('30');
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

  function renderEntityPicker(
    type: string,
    value: string,
    onChange: (id: string) => void,
  ) {
    if (type === 'Property' && canReadProperties) {
      return (
        <select
          className="opsflow-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Select property…</option>
          {(propertiesQuery.data?.data ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      );
    }
    if (type === 'Client' && canReadClients) {
      return (
        <select
          className="opsflow-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Select client…</option>
          {(clientsQuery.data?.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      );
    }
    if (type === 'WorkflowInstance' && canReadWorkflows) {
      return (
        <select
          className="opsflow-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Select workflow…</option>
          {(workflowsQuery.data?.data ?? []).map((w) => (
            <option key={w.id} value={w.id}>
              {w.templateName || w.id}
            </option>
          ))}
        </select>
      );
    }
    return (
      <input
        className="opsflow-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Entity UUID"
      />
    );
  }

  if (!meQuery.data) {
    return <p className="text-opsflow-text-secondary">Loading…</p>;
  }

  if (!canRead) {
    return (
      <div>
        <PageHeader title="Documents" />
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to view documents.
        </p>
      </div>
    );
  }

  const rows = listQuery.data?.data ?? [];
  const meta = listQuery.data?.meta;

  return (
    <div>
      <PageHeader
        title="Documents"
        actions={
          canWrite ? (
            <button
              type="button"
              className="opsflow-btn-gold"
              onClick={() => setShowUpload(true)}
            >
              + Upload document
            </button>
          ) : null
        }
      />

      {showUpload && canWrite ? (
        <section className="opsflow-card mb-6">
          <h2 className="mb-4 text-base font-semibold">Upload document</h2>
          <form onSubmit={onSubmit} className="grid max-w-xl gap-3">
            <label className="grid gap-1 text-sm font-medium">
              Title
              <input
                className="opsflow-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Category
              <select
                className="opsflow-input"
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
                required
              >
                <option value="">Select category…</option>
                {DOCUMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Tags (comma separated)
              <input
                className="opsflow-input"
                value={uploadTags}
                onChange={(e) => setUploadTags(e.target.value)}
                placeholder="e.g. contract, vendor, Q3"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-sm font-medium">
                Expiration Date (optional)
                <input
                  type="date"
                  className="opsflow-input"
                  value={uploadExpiresAt}
                  onChange={(e) => setUploadExpiresAt(e.target.value)}
                />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Alert Threshold (days before)
                <input
                  type="number"
                  className="opsflow-input"
                  value={uploadAlertDays}
                  onChange={(e) => setUploadAlertDays(e.target.value)}
                  min="1"
                  max="365"
                />
              </label>
            </div>
            <label className="grid gap-1 text-sm font-medium">
              File
              <input
                type="file"
                className="text-sm"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Linked entity type (optional)
              <select
                className="opsflow-input"
                value={uploadLinkType}
                onChange={(e) => {
                  setUploadLinkType(e.target.value);
                  setUploadLinkId('');
                }}
              >
                <option value="">None</option>
                {DOCUMENT_LINK_ENTITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            {uploadLinkType ? (
              <label className="grid gap-1 text-sm font-medium">
                Linked entity
                {renderEntityPicker(uploadLinkType, uploadLinkId, setUploadLinkId)}
              </label>
            ) : null}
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
                {uploadMutation.isPending ? 'Uploading…' : 'Upload document'}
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

      <form onSubmit={onFilter}>
        <FilterBar>
          <label className="grid min-w-[200px] flex-1 gap-1 text-xs font-medium text-opsflow-text-secondary">
            Search
            <input
              className="opsflow-input"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search documents…"
            />
          </label>
          <label className="grid gap-1 text-xs font-medium text-opsflow-text-secondary">
            Category
            <select
              className="opsflow-input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Any</option>
              {DOCUMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-opsflow-text-secondary">
            Linked type
            <select
              className="opsflow-input"
              value={linkType}
              onChange={(e) => {
                setLinkType(e.target.value);
                setLinkId('');
              }}
            >
              <option value="">Any</option>
              {DOCUMENT_LINK_ENTITY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          {linkType ? (
            <label className="grid min-w-[180px] gap-1 text-xs font-medium text-opsflow-text-secondary">
              Linked to
              {renderEntityPicker(linkType, linkId, setLinkId)}
            </label>
          ) : null}
          <button type="submit" className="opsflow-btn-primary">
            Apply
          </button>
        </FilterBar>
      </form>

      {listQuery.isLoading ? (
        <p className="text-opsflow-text-secondary">Loading documents…</p>
      ) : null}
      {listQuery.isError ? (
        <p role="alert" className="text-opsflow-danger">
          Failed to load documents.
        </p>
      ) : null}
      {!listQuery.isLoading && !listQuery.isError && rows.length === 0 ? (
        <p className="text-opsflow-text-secondary">No documents match.</p>
      ) : null}
      {!listQuery.isLoading && rows.length > 0 ? (
        <DocumentsTable
          rows={rows}
          linkLabels={linkLabels}
          footer={
            meta ? (
              <TablePaginationFooter
                page={page}
                pageSize={pageSize}
                total={meta.total}
                rowCount={rows.length}
                onPageChange={setPage}
              />
            ) : null
          }
        />
      ) : null}
    </div>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense fallback={<p className="text-opsflow-text-secondary">Loading…</p>}>
      <DocumentsPageInner />
    </Suspense>
  );
}
