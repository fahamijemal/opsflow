import assert from 'node:assert/strict';
import { after, before, it } from 'node:test';
import React, { createElement, type ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import { API_PATHS, type ServiceDto, type ServiceRequestDto } from '@opsflow/shared';
import ServicesPage from '../app/(dashboard)/services/page';
import PortalServicesPage from '../app/portal/services/page';
import PortalMyServicesPage from '../app/portal/my-services/page';
import ServiceRequestQueuePage from '../app/(dashboard)/service-requests/page';
import { apiFetch } from './api';

before(() => Object.defineProperty(globalThis, 'React', { value: React, configurable: true }));
after(() => Reflect.deleteProperty(globalThis, 'React'));

const service: ServiceDto = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Custom Software Development',
  description: 'Bespoke software solutions.',
  category: 'Software Development',
  status: 'Published',
  defaultWorkflowTemplateId: null,
  estimatedDurationDays: 30,
  createdAt: '2026-09-20T00:00:00.000Z',
  updatedAt: '2026-09-20T00:00:00.000Z',
};

const request: ServiceRequestDto = {
  id: '33333333-3333-4333-8333-333333333333',
  serviceId: service.id,
  serviceName: service.name,
  clientId: '44444444-4444-4444-8444-444444444444',
  clientName: 'Demo Client',
  title: 'Internal CRM Platform',
  description: null,
  budgetNote: null,
  expectedTimelineNote: null,
  status: 'Submitted',
  assignedStaffUserId: null,
  assignedStaffName: null,
  workflowInstanceId: null,
  progressPercent: 0,
  currentStage: null,
  currentStageName: null,
  nextStageName: null,
  slaState: 'onTrack',
  createdAt: service.createdAt,
  updatedAt: service.updatedAt,
};

const screens: {
  name: string;
  component: ComponentType;
  queryKey: QueryKey;
  path: string;
  rows: ServiceDto[] | ServiceRequestDto[];
  expected: string;
}[] = [
  { name: 'staff catalog', component: ServicesPage, queryKey: ['services', { q: '', status: '' }], path: API_PATHS.services, rows: [service], expected: service.name },
  { name: 'portal catalog', component: PortalServicesPage, queryKey: ['services', { portal: true }], path: API_PATHS.services, rows: [service], expected: service.name },
  { name: 'My Services', component: PortalMyServicesPage, queryKey: ['service-requests', { portal: true }], path: API_PATHS.serviceRequests, rows: [request], expected: request.title },
  { name: 'staff request queue', component: ServiceRequestQueuePage, queryKey: ['service-requests', { status: '', slaState: '', assignedToMe: false }], path: API_PATHS.serviceRequests, rows: [request], expected: request.title },
];

for (const screen of screens) {
  it(`${screen.name} renders rows from the unwrapped API response`, async (context) => {
    context.mock.method(globalThis, 'fetch', async () => Response.json({ data: screen.rows }));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    context.after(() => client.clear());
    client.setQueryData(['auth', 'me'], { permissions: ['services:read', 'service-requests:read'] });
    await client.fetchQuery({
      queryKey: screen.queryKey,
      queryFn: () => apiFetch<ServiceDto[] | ServiceRequestDto[]>(screen.path),
    });

    const html = renderToString(
      createElement(QueryClientProvider, { client }, createElement(screen.component)),
    );

    assert.ok(html.includes(screen.expected), `${screen.name} should display ${screen.expected}`);
  });
}
