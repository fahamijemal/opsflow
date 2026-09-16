'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import type { AuthUserDto, ServiceDto, ServiceRequestDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { PageHeader } from '@/components/ui/PageHeader';

function RequestServiceForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const presetServiceId = searchParams.get('serviceId') ?? '';

  const [serviceId, setServiceId] = useState(presetServiceId);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [budgetNote, setBudgetNote] = useState('');
  const [expectedTimelineNote, setExpectedTimelineNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const canCreate =
    meQuery.data?.permissions.includes('service-requests:write') ?? false;

  const servicesQuery = useQuery({
    queryKey: ['services', { portal: true }],
    enabled: (meQuery.data?.permissions.includes('services:read') ?? false) === true,
    queryFn: () => apiFetch<{ data: ServiceDto[] }>(API_PATHS.services),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch<ServiceRequestDto>(API_PATHS.serviceRequests, {
        method: 'POST',
        body: JSON.stringify({
          serviceId,
          title: title.trim(),
          description: description.trim() || null,
          budgetNote: budgetNote.trim() || null,
          expectedTimelineNote: expectedTimelineNote.trim() || null,
        }),
      }),
    onSuccess: () => router.push('/portal/my-services'),
    onError: (err: unknown) => {
      setError(err instanceof ApiError ? err.message : 'Failed to submit request');
    },
  });

  const services = servicesQuery.data?.data ?? [];

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!serviceId) {
      setError('Please choose a service');
      return;
    }
    createMutation.mutate();
  }

  return (
    <div>
      <Breadcrumb
        items={[
          { label: 'Browse services', href: '/portal/services' },
          { label: 'Request service' },
        ]}
      />
      <PageHeader
        title="Request a service"
        subtitle="Tell us what you need and we will get back to you."
      />

      {!canCreate ? (
        <p role="alert" className="text-opsflow-danger">
          You do not have permission to submit requests.
        </p>
      ) : (
        <form onSubmit={onSubmit} className="opsflow-card grid max-w-2xl gap-4">
          <label className="grid gap-1 text-sm font-medium">
            Service
            <select
              className="opsflow-input"
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              required
            >
              <option value="">Select a service…</option>
              {services.map((svc) => (
                <option key={svc.id} value={svc.id}>
                  {svc.name}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-sm font-medium">
            Title
            <input
              className="opsflow-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              required
              placeholder="Short summary of your request"
            />
          </label>

          <label className="grid gap-1 text-sm font-medium">
            Description
            <textarea
              className="opsflow-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="What do you need built or delivered?"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium">
              Budget note (optional)
              <input
                className="opsflow-input"
                value={budgetNote}
                onChange={(e) => setBudgetNote(e.target.value)}
                placeholder="e.g. ~$15k"
              />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Expected timeline (optional)
              <input
                className="opsflow-input"
                value={expectedTimelineNote}
                onChange={(e) => setExpectedTimelineNote(e.target.value)}
                placeholder="e.g. 3 months"
              />
            </label>
          </div>

          {error ? (
            <p role="alert" className="m-0 text-sm text-opsflow-danger">
              {error}
            </p>
          ) : null}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="opsflow-btn-primary"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? 'Submitting…' : 'Submit request'}
            </button>
            <Link
              href="/portal/services"
              className="text-sm text-opsflow-text-secondary hover:underline"
            >
              Cancel
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}

export default function PortalRequestServicePage() {
  return (
    <Suspense fallback={<p className="text-opsflow-text-secondary">Loading…</p>}>
      <RequestServiceForm />
    </Suspense>
  );
}
