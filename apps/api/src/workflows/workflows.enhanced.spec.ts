import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HttpException } from '@nestjs/common';
import type { WorkflowStageDef } from '@opsflow/shared';
import { NotificationsService } from '../notifications/notifications.service';
import { WorkflowsService } from './workflows.service';

const TEMPLATE_ID = '11111111-1111-4111-8111-111111111111';
const INSTANCE_ID = '22222222-2222-4222-8222-222222222222';
const REQUEST_ID = '33333333-3333-4333-8333-333333333333';
const CLIENT_ID = '44444444-4444-4444-8444-444444444444';
const CLIENT_USER_ID = '55555555-5555-4555-8555-555555555555';
const STAFF_ID = '66666666-6666-4666-8666-666666666666';
const MANAGER_ID = '77777777-7777-4777-8777-777777777777';

function errorCode(err: unknown): string {
  assert.ok(err instanceof HttpException);
  const body = err.getResponse() as { error?: { code?: string } };
  return body.error?.code ?? '';
}

const STAGES: WorkflowStageDef[] = [
  {
    key: 'intake',
    name: 'Intake',
    assigneeType: 'role',
    assigneeRole: 'staff',
    assigneeUserId: null,
  },
  {
    key: 'client_review',
    name: 'Client Review',
    assigneeType: 'client',
    assigneeRole: null,
    assigneeUserId: null,
    dueInDays: 2,
    commentRequired: true,
  },
  {
    key: 'done',
    name: 'Done',
    assigneeType: 'role',
    assigneeRole: 'manager',
    assigneeUserId: null,
  },
];

function createHarness() {
  const templates = [
    {
      id: TEMPLATE_ID,
      name: 'Delivery',
      stages: STAGES as unknown,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];
  const instances: Array<Record<string, any>> = [];
  const transitions: Array<Record<string, any>> = [];
  const notifications: Array<Record<string, any>> = [];
  const serviceRequests = [
    { id: REQUEST_ID, clientId: CLIENT_ID, status: 'InDelivery' },
  ];
  const users = [
    { id: STAFF_ID, role: 'staff', status: 'active', displayName: 'Staff' },
    { id: MANAGER_ID, role: 'manager', status: 'active', displayName: 'Manager' },
    { id: CLIENT_USER_ID, role: 'client', status: 'active', displayName: 'Client', clientId: CLIENT_ID },
  ];

  const prisma = {
    $transaction: async (ops: unknown) =>
      Array.isArray(ops) ? Promise.all(ops as Promise<unknown>[]) : ops,
    workflowTemplate: {
      count: async () => templates.length,
      findMany: async () => templates,
      findUnique: async ({ where }: { where: { id: string } }) =>
        templates.find((t) => t.id === where.id) ?? null,
      create: async ({ data }: { data: { name: string; stages: unknown } }) => {
        const row = {
          id: TEMPLATE_ID,
          name: data.name,
          stages: data.stages,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        templates.push(row);
        return row;
      },
    },
    workflowInstance: {
      count: async () => instances.length,
      findMany: async () => instances,
      findUnique: async ({ where, include }: { where: { id: string }; include?: any }) => {
        const row = instances.find((i) => i.id === where.id);
        if (!row) return null;
        const template = templates.find((t) => t.id === row.templateId)!;
        const result: Record<string, unknown> = { ...row };
        if (include?.template) result.template = template;
        if (include?.transitions) {
          result.transitions = transitions
            .filter((t) => t.workflowInstanceId === row.id)
            .map((t) => ({ ...t, actor: users.find((u) => u.id === t.actorId) }));
        }
        return result;
      },
      create: async ({ data }: { data: Record<string, any> }) => {
        const row = {
          id: instances.length === 0 ? INSTANCE_ID : `${INSTANCE_ID.slice(0, -1)}9`,
          assigneeOverrideUserId: null,
          assigneeOverrideRole: null,
          stageEnteredAt: null,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        instances.push(row);
        return row;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, any> }) => {
        const row = instances.find((i) => i.id === where.id)!;
        Object.assign(row, data, { updatedAt: new Date() });
        return row;
      },
    },
    workflowTransition: {
      create: async ({ data }: { data: Record<string, any> }) => {
        const row = { id: `t-${transitions.length + 1}`, ...data, createdAt: new Date() };
        transitions.push(row);
        return row;
      },
    },
    user: {
      findMany: async ({ where }: { where: { role?: string; clientId?: string } }) =>
        users.filter(
          (u) =>
            (where.role === undefined || u.role === where.role) &&
            (where.clientId === undefined || u.clientId === where.clientId),
        ),
      findFirst: async ({ where }: { where: { clientId?: string } }) =>
        users.find((u) => u.clientId === where.clientId) ?? null,
      findUnique: async ({ where }: { where: { id: string } }) =>
        users.find((u) => u.id === where.id) ?? null,
    },
    serviceRequest: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        serviceRequests.find((r) => r.id === where.id) ?? null,
      update: async ({ where, data }: { where: { id: string }; data: Record<string, any> }) => {
        const row = serviceRequests.find((r) => r.id === where.id)!;
        Object.assign(row, data);
        return row;
      },
    },
    property: { findUnique: async () => null },
    client: { findUnique: async () => null },
    document: { findUnique: async () => null },
    notification: {
      create: async ({ data }: { data: Record<string, any> }) => {
        notifications.push(data);
        return { id: `n-${notifications.length}`, ...data, isRead: false, createdAt: new Date() };
      },
    },
  };

  const notificationsService = new NotificationsService(prisma as never);
  const service = new WorkflowsService(prisma as never, notificationsService);
  return { service, instances, transitions, notifications, serviceRequests, templates };
}

describe('WorkflowsService — enhanced stages (workflow-005)', () => {
  it('persists dueInDays / commentRequired / client assignee on templates', async () => {
    const { service } = createHarness();
    const dto = await service.createTemplate({
      name: 'With SLA',
      stages: STAGES as unknown,
    });
    const clientStage = dto.stages.find((s) => s.key === 'client_review');
    assert.equal(clientStage?.assigneeType, 'client');
    assert.equal(clientStage?.dueInDays, 2);
    assert.equal(clientStage?.commentRequired, true);
  });

  it('rejects advance without a comment when commentRequired', async () => {
    const { service, instances } = createHarness();
    await service.startInstanceForServiceRequest(STAFF_ID, TEMPLATE_ID, REQUEST_ID);
    instances[0]!.currentStage = 'client_review';
    await assert.rejects(
      () =>
        service.advance(
          INSTANCE_ID,
          { userId: CLIENT_USER_ID, roleCode: 'client', clientId: CLIENT_ID },
          {},
        ),
      (err) => errorCode(err) === 'COMMENT_REQUIRED',
    );
  });

  it('allows only the linked client portal user to advance a client stage', async () => {
    const { service, instances } = createHarness();
    await service.startInstanceForServiceRequest(STAFF_ID, TEMPLATE_ID, REQUEST_ID);
    instances[0]!.currentStage = 'client_review';

    await assert.rejects(
      () =>
        service.advance(
          INSTANCE_ID,
          { userId: STAFF_ID, roleCode: 'staff', clientId: null },
          { comment: 'nope' },
        ),
      (err) => errorCode(err) === 'FORBIDDEN',
    );

    await assert.rejects(
      () =>
        service.advance(
          INSTANCE_ID,
          { userId: CLIENT_USER_ID, roleCode: 'client', clientId: 'other-client' },
          { comment: 'nope' },
        ),
      (err) => errorCode(err) === 'FORBIDDEN',
    );

    const advanced = await service.advance(
      INSTANCE_ID,
      { userId: CLIENT_USER_ID, roleCode: 'client', clientId: CLIENT_ID },
      { comment: 'Looks good' },
    );
    assert.equal(advanced.currentStage, 'done');
  });
});

describe('WorkflowsService — ServiceRequest binding (workflow-007)', () => {
  it('links instances to ServiceRequest and tracks progress', async () => {
    const { service } = createHarness();
    const started = await service.startInstanceForServiceRequest(
      STAFF_ID,
      TEMPLATE_ID,
      REQUEST_ID,
    );
    assert.equal(started.linkedEntityType, 'ServiceRequest');
    assert.equal(started.linkedEntityId, REQUEST_ID);
    assert.equal(started.progressPercent, 0);

    const advanced = await service.advance(
      INSTANCE_ID,
      { userId: STAFF_ID, roleCode: 'staff' },
      { comment: 'intake done' },
    );
    // 1 of 3 stages complete → floor(1/3 * 100)
    assert.equal(advanced.progressPercent, 33);
    assert.equal(advanced.currentStage, 'client_review');
  });
});

describe('WorkflowsService — SLA visibility (workflow-009)', () => {
  it('reports breached when the current stage is overdue, without reassigning', async () => {
    const { service, instances } = createHarness();
    await service.startInstanceForServiceRequest(STAFF_ID, TEMPLATE_ID, REQUEST_ID);
    instances[0]!.currentStage = 'client_review';
    instances[0]!.stageEnteredAt = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);

    const dto = await service.getInstance(INSTANCE_ID);
    assert.equal(dto.slaState, 'breached');
    assert.equal(dto.assigneeOverrideUserId ?? null, null);
    assert.ok(dto.currentStageDueAt);
  });

  it('reports onTrack when the stage has no SLA window', async () => {
    const { service } = createHarness();
    await service.startInstanceForServiceRequest(STAFF_ID, TEMPLATE_ID, REQUEST_ID);
    const dto = await service.getInstance(INSTANCE_ID);
    assert.equal(dto.slaState, 'onTrack');
  });
});

describe('WorkflowsService — reassign & cancel (workflow-006)', () => {
  it('cancels a running instance, writes an audit transition, and syncs the request', async () => {
    const { service, transitions, serviceRequests } = createHarness();
    await service.startInstanceForServiceRequest(STAFF_ID, TEMPLATE_ID, REQUEST_ID);

    const dto = await service.cancel(
      INSTANCE_ID,
      { userId: MANAGER_ID, roleCode: 'manager' },
      { comment: 'client withdrew' },
    );
    assert.equal(dto.status, 'Cancelled');
    assert.ok(transitions.some((t) => t.action === 'cancel'));
    assert.equal(serviceRequests[0]!.status, 'Cancelled');
  });

  it('forbids non-manager cancel', async () => {
    const { service } = createHarness();
    await service.startInstanceForServiceRequest(STAFF_ID, TEMPLATE_ID, REQUEST_ID);
    await assert.rejects(
      () => service.cancel(INSTANCE_ID, { userId: STAFF_ID, roleCode: 'staff' }, {}),
      (err) => errorCode(err) === 'FORBIDDEN',
    );
  });

  it('reassign changes who may advance the current stage', async () => {
    const { service } = createHarness();
    await service.startInstanceForServiceRequest(STAFF_ID, TEMPLATE_ID, REQUEST_ID);

    await service.reassign(
      INSTANCE_ID,
      { userId: MANAGER_ID, roleCode: 'manager' },
      { assigneeUserId: MANAGER_ID },
    );

    // staff is the template assignee but the override points at the manager.
    await assert.rejects(
      () => service.advance(INSTANCE_ID, { userId: STAFF_ID, roleCode: 'staff' }, {}),
      (err) => errorCode(err) === 'FORBIDDEN',
    );

    const advanced = await service.advance(
      INSTANCE_ID,
      { userId: MANAGER_ID, roleCode: 'manager' },
      {},
    );
    assert.equal(advanced.currentStage, 'client_review');
  });
});
