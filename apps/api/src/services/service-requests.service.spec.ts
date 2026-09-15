import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HttpException } from '@nestjs/common';
import type { RequestUser } from '../foundation/auth/current-user.decorator';
import { ServiceRequestsService } from './service-requests.service';

const SERVICE_ID = '11111111-1111-4111-8111-111111111111';
const CLIENT_A = '22222222-2222-4222-8222-222222222222';
const CLIENT_B = '33333333-3333-4333-8333-333333333333';
const REQ_A = '44444444-4444-4444-8444-444444444444';
const REQ_B = '55555555-5555-4555-8555-555555555555';
const STAFF_ID = '66666666-6666-4666-8666-666666666666';
const CLIENT_USER = '77777777-7777-4777-8777-777777777777';
const WF_ID = '88888888-8888-4888-8888-888888888888';

const CLIENT_ACTOR: RequestUser = {
  userId: CLIENT_USER,
  email: 'client@dev.local',
  roleCode: 'client',
  clientId: CLIENT_A,
  isPlatformAdmin: false,
};

const STAFF_ACTOR: RequestUser = {
  userId: STAFF_ID,
  email: 'staff@dev.local',
  roleCode: 'staff',
  clientId: null,
  isPlatformAdmin: false,
};

function errorCode(err: unknown): string {
  assert.ok(err instanceof HttpException);
  const body = err.getResponse() as { error?: { code?: string } };
  return body.error?.code ?? '';
}

type Row = Record<string, any>;

function makeRow(overrides: Row): Row {
  return {
    id: REQ_A,
    serviceId: SERVICE_ID,
    clientId: CLIENT_A,
    title: 'Website Redesign',
    description: null,
    budgetNote: null,
    expectedTimelineNote: null,
    status: 'Submitted',
    workflowInstanceId: null,
    assignedStaffUserId: null,
    createdByUserId: CLIENT_USER,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    service: { id: SERVICE_ID, name: 'Website Development', status: 'Published', defaultWorkflowTemplateId: null },
    client: { id: CLIENT_A, name: 'Acme' },
    assignedStaff: null,
    workflowInstance: null,
    ...overrides,
  };
}

function createHarness(seedRows: Row[], opts: { serviceTemplateId?: string | null } = {}) {
  const rows = seedRows;
  const comments: Row[] = [];
  const createdNotifications: Row[] = [];
  const startedWorkflows: string[] = [];

  const prisma = {
    serviceRequest: {
      findMany: async ({ where }: { where: Row }) =>
        rows.filter(
          (r) =>
            (where.clientId === undefined || r.clientId === where.clientId) &&
            (where.assignedStaffUserId === undefined ||
              r.assignedStaffUserId === where.assignedStaffUserId) &&
            (where.status === undefined || r.status === where.status),
        ),
      findUnique: async ({ where }: { where: { id: string } }) =>
        rows.find((r) => r.id === where.id) ?? null,
      create: async ({ data }: { data: Row }) => {
        const row = makeRow({
          ...data,
          id: REQ_B,
          service: { id: data.serviceId, name: 'Custom Software Development', status: 'Published' },
          client: { id: data.clientId, name: 'Acme' },
        });
        rows.push(row);
        return row;
      },
      update: async ({ where, data }: { where: { id: string }; data: Row }) => {
        const row = rows.find((r) => r.id === where.id)!;
        Object.assign(row, data);
        return row;
      },
    },
    service: {
      findUnique: async () => ({
        id: SERVICE_ID,
        name: 'Custom Software Development',
        status: 'Published',
        defaultWorkflowTemplateId: opts.serviceTemplateId ?? null,
      }),
    },
    client: { findUnique: async () => ({ id: CLIENT_A, name: 'Acme' }) },
    user: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        where.id === STAFF_ID ? { id: STAFF_ID, role: 'staff' } : null,
      findMany: async ({ where }: { where: Row }) =>
        where.clientId
          ? [{ id: CLIENT_USER }]
          : [{ id: STAFF_ID }],
    },
    requestComment: {
      findMany: async ({ where }: { where: Row }) =>
        comments.filter((c) => c.serviceRequestId === where.serviceRequestId),
      create: async ({ data }: { data: Row }) => {
        const row = { id: `c-${comments.length + 1}`, ...data, createdAt: new Date(), author: { displayName: 'Author' } };
        comments.push(row);
        return row;
      },
    },
    notification: { create: async () => ({}) },
  };

  const notifications = {
    createMany: async (inputs: Row[]) => {
      createdNotifications.push(...inputs);
      return [];
    },
  };

  const workflows = {
    summarizeInstance: (row: Row) => row.__summary,
    startInstanceForServiceRequest: async (_actor: string, _templateId: string, reqId: string) => {
      startedWorkflows.push(reqId);
      return { id: WF_ID };
    },
    cancel: async () => ({ id: WF_ID, status: 'Cancelled' }),
  } as never;

  const service = new ServiceRequestsService(
    prisma as never,
    notifications as never,
    workflows,
  );
  return { service, rows, createdNotifications, startedWorkflows, comments };
}

function summary(partial: Partial<Row>) {
  return {
    progressPercent: 0,
    currentStage: 'intake',
    currentStageName: 'Intake',
    nextStageName: 'Client Review',
    slaState: 'onTrack',
    ...partial,
  };
}

describe('ServiceRequestsService — CRUD & auto workflow start (service-003)', () => {
  it('auto-starts the default workflow and moves status to InDelivery', async () => {
    const { service, startedWorkflows } = createHarness([], {
      serviceTemplateId: '99999999-9999-4999-8999-999999999999',
    });
    const dto = await service.createServiceRequest(CLIENT_ACTOR, {
      serviceId: SERVICE_ID,
      title: 'New build',
    });
    assert.equal(dto.status, 'InDelivery');
    assert.equal(dto.workflowInstanceId, WF_ID);
    assert.deepEqual(startedWorkflows, [REQ_B]);
  });

  it('leaves the request in Submitted when the service has no default template', async () => {
    const { service } = createHarness([]);
    const dto = await service.createServiceRequest(CLIENT_ACTOR, {
      serviceId: SERVICE_ID,
      title: 'New build',
    });
    assert.equal(dto.status, 'Submitted');
    assert.equal(dto.workflowInstanceId, null);
  });
});

describe('ServiceRequestsService — scoping & queue filters (service-005 / service-007)', () => {
  it('clients only see their own requests', async () => {
    const { service } = createHarness([
      makeRow({ id: REQ_A, clientId: CLIENT_A }),
      makeRow({ id: REQ_B, clientId: CLIENT_B }),
    ]);
    const { data } = await service.listServiceRequests(CLIENT_ACTOR, {});
    assert.deepEqual(data.map((d) => d.id), [REQ_A]);
  });

  it('rejects staff-only filters for portal clients', async () => {
    const { service } = createHarness([makeRow({})]);
    await assert.rejects(
      () => service.listServiceRequests(CLIENT_ACTOR, { assignedToMe: true }),
      (err) => errorCode(err) === 'FORBIDDEN',
    );
    await assert.rejects(
      () => service.listServiceRequests(CLIENT_ACTOR, { slaState: 'breached' }),
      (err) => errorCode(err) === 'FORBIDDEN',
    );
  });

  it('filters the staff queue by assignee and slaState', async () => {
    const { service } = createHarness([
      makeRow({
        id: REQ_A,
        assignedStaffUserId: STAFF_ID,
        workflowInstance: { template: {}, __summary: summary({ slaState: 'breached' }) },
      }),
      makeRow({
        id: REQ_B,
        assignedStaffUserId: STAFF_ID,
        workflowInstance: { template: {}, __summary: summary({ slaState: 'onTrack' }) },
      }),
      makeRow({ id: 'req-c', assignedStaffUserId: null }),
    ]);

    const mine = await service.listServiceRequests(STAFF_ACTOR, { assignedToMe: true });
    assert.deepEqual(mine.data.map((d) => d.id), [REQ_A, REQ_B]);

    const breached = await service.listServiceRequests(STAFF_ACTOR, { slaState: 'breached' });
    assert.deepEqual(breached.data.map((d) => d.id), [REQ_A]);

    // breached rows sort ahead of healthy ones
    const all = await service.listServiceRequests(STAFF_ACTOR, {});
    assert.equal(all.data[0]!.id, REQ_A);
  });

  it('enriches list rows with progress and stage info', async () => {
    const { service } = createHarness([
      makeRow({
        workflowInstanceId: WF_ID,
        workflowInstance: {
          template: {},
          __summary: summary({ progressPercent: 33, currentStageName: 'Development' }),
        },
      }),
    ]);
    const { data } = await service.listServiceRequests(STAFF_ACTOR, {});
    assert.equal(data[0]!.progressPercent, 33);
    assert.equal(data[0]!.currentStageName, 'Development');
    assert.equal(data[0]!.clientName, 'Acme');
  });
});

describe('ServiceRequestsService — comments (service-006)', () => {
  it('rejects an empty comment body', async () => {
    const { service } = createHarness([makeRow({ clientId: CLIENT_A })]);
    await assert.rejects(
      () => service.createComment(REQ_A, STAFF_ACTOR, { body: '   ' }),
      (err) => errorCode(err) === 'VALIDATION_ERROR',
    );
  });

  it('forbids a client from commenting on another client’s request', async () => {
    const { service } = createHarness([makeRow({ id: REQ_B, clientId: CLIENT_B })]);
    await assert.rejects(
      () => service.createComment(REQ_B, CLIENT_ACTOR, { body: 'hi' }),
      (err) => errorCode(err) === 'FORBIDDEN',
    );
  });

  it('notifies the client when staff comment (collab-005)', async () => {
    const { service, createdNotifications } = createHarness([
      makeRow({ clientId: CLIENT_A, assignedStaffUserId: STAFF_ID }),
    ]);
    await service.createComment(REQ_A, STAFF_ACTOR, { body: 'Progress update' });
    assert.equal(createdNotifications.length, 1);
    assert.equal(createdNotifications[0]!.type, 'service_request_comment');
    assert.equal(createdNotifications[0]!.userId, CLIENT_USER);
  });
});
