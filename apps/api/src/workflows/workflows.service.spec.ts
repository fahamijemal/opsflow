import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
} from '@nestjs/common';
import { NotificationsService } from '../notifications/notifications.service';
import { WorkflowsService } from './workflows.service';

const TEMPLATE_ID = '11111111-1111-4111-8111-111111111111';
const INSTANCE_ID = '22222222-2222-4222-8222-222222222222';
const PROPERTY_ID = '33333333-3333-4333-8333-333333333333';
const MANAGER_ID = '44444444-4444-4444-8444-444444444444';
const STAFF_ID = '55555555-5555-4555-8555-555555555555';
const ADMIN_ID = '66666666-6666-4666-8666-666666666666';
const TRANS_ID = '77777777-7777-4777-8777-777777777777';

function errorPayload(err: unknown): { code?: string; message?: string } {
  assert.ok(err instanceof HttpException);
  const body = err.getResponse() as {
    error?: { code?: string; message?: string };
  };
  return body.error ?? {};
}

const STAGES = [
  {
    key: 'submit',
    name: 'Submitted',
    assigneeType: 'role',
    assigneeRole: 'staff',
    assigneeUserId: null,
  },
  {
    key: 'manager_review',
    name: 'Manager Review',
    assigneeType: 'role',
    assigneeRole: 'manager',
    assigneeUserId: null,
  },
  {
    key: 'finance',
    name: 'Finance',
    assigneeType: 'role',
    assigneeRole: 'admin',
    assigneeUserId: null,
  },
];

function createService() {
  const templates: Array<{
    id: string;
    name: string;
    stages: unknown;
    createdAt: Date;
    updatedAt: Date;
  }> = [];
  const instances: Array<{
    id: string;
    templateId: string;
    linkedEntityType: string;
    linkedEntityId: string;
    currentStage: string;
    status: string;
    createdAt: Date;
    updatedAt: Date;
  }> = [];
  const transitions: Array<{
    id: string;
    workflowInstanceId: string;
    fromStage: string | null;
    toStage: string;
    actorId: string;
    comment: string | null;
    action: string;
    createdAt: Date;
  }> = [];
  const notifications: Array<{
    userId: string;
    type: string;
    message: string;
    linkedEntityType: string | null;
    linkedEntityId: string | null;
  }> = [];
  const users = [
    { id: MANAGER_ID, role: 'manager', status: 'active', displayName: 'Mgr' },
    { id: STAFF_ID, role: 'staff', status: 'active', displayName: 'Staff' },
    { id: ADMIN_ID, role: 'admin', status: 'active', displayName: 'Admin' },
  ];
  let tSeq = 0;
  let iSeq = 0;
  let trSeq = 0;

  const actors: Record<string, { id: string; displayName: string }> = {
    [MANAGER_ID]: { id: MANAGER_ID, displayName: 'Mgr' },
    [STAFF_ID]: { id: STAFF_ID, displayName: 'Staff' },
    [ADMIN_ID]: { id: ADMIN_ID, displayName: 'Admin' },
  };

  const prisma = {
    $transaction: async (ops: unknown) => {
      if (Array.isArray(ops)) return Promise.all(ops as Promise<unknown>[]);
      return ops;
    },
    workflowTemplate: {
      count: async () => templates.length,
      findMany: async ({ skip, take }: { skip: number; take: number }) =>
        [...templates]
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(skip, skip + take),
      findUnique: async ({ where }: { where: { id: string } }) =>
        templates.find((t) => t.id === where.id) ?? null,
      create: async ({
        data,
      }: {
        data: { name: string; stages: unknown };
      }) => {
        tSeq += 1;
        const now = new Date();
        const row = {
          id: TEMPLATE_ID,
          name: data.name,
          stages: data.stages,
          createdAt: now,
          updatedAt: now,
        };
        templates.push(row);
        return row;
      },
    },
    workflowInstance: {
      count: async () => instances.length,
      findMany: async ({ skip, take }: { skip: number; take: number }) =>
        [...instances]
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(skip, skip + take)
          .map((i) => ({
            ...i,
            template: templates.find((t) => t.id === i.templateId)!,
          })),
      findUnique: async ({
        where,
        include,
      }: {
        where: { id: string };
        include?: {
          template?: boolean;
          transitions?: {
            orderBy: { createdAt: 'asc' };
            include: { actor: true };
          };
        };
      }) => {
        const row = instances.find((i) => i.id === where.id);
        if (!row) return null;
        const template = templates.find((t) => t.id === row.templateId)!;
        const result: Record<string, unknown> = { ...row };
        if (include?.template) result.template = template;
        if (include?.transitions) {
          result.transitions = transitions
            .filter((t) => t.workflowInstanceId === row.id)
            .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
            .map((t) => ({ ...t, actor: actors[t.actorId] }));
        }
        return result;
      },
      create: async ({
        data,
      }: {
        data: {
          templateId: string;
          linkedEntityType: string;
          linkedEntityId: string;
          currentStage: string;
          status: string;
        };
      }) => {
        iSeq += 1;
        const now = new Date();
        const row = {
          id: INSTANCE_ID,
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        instances.push(row);
        return row;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<{ currentStage: string; status: string }>;
      }) => {
        const row = instances.find((i) => i.id === where.id)!;
        Object.assign(row, data, { updatedAt: new Date() });
        return row;
      },
    },
    workflowTransition: {
      create: async ({
        data,
      }: {
        data: {
          workflowInstanceId: string;
          fromStage: string | null;
          toStage: string;
          actorId: string;
          comment: string | null;
          action: string;
        };
      }) => {
        trSeq += 1;
        const row = {
          id: `${TRANS_ID.slice(0, -1)}${trSeq}`,
          ...data,
          createdAt: new Date(Date.now() + trSeq),
        };
        transitions.push(row);
        return row;
      },
    },
    property: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        where.id === PROPERTY_ID
          ? { id: PROPERTY_ID, archivedAt: null }
          : null,
    },
    client: { findUnique: async () => null },
    document: { findUnique: async () => null },
    user: {
      findMany: async ({
        where,
      }: {
        where: { role: string; status: string };
        select: { id: true };
      }) =>
        users
          .filter((u) => u.role === where.role && u.status === where.status)
          .map((u) => ({ id: u.id })),
    },
    notification: {
      create: async ({
        data,
      }: {
        data: {
          userId: string;
          type: string;
          message: string;
          linkedEntityType: string | null;
          linkedEntityId: string | null;
        };
      }) => {
        notifications.push(data);
        return {
          id: `n-${notifications.length}`,
          ...data,
          isRead: false,
          createdAt: new Date(),
        };
      },
    },
  };

  const notificationsService = new NotificationsService(prisma as never);
  const service = new WorkflowsService(prisma as never, notificationsService);
  return { service, notifications, instances, templates };
}

describe('WorkflowsService', () => {
  it('creates a template with ordered stages', async () => {
    const { service } = createService();
    const tpl = await service.createTemplate({
      name: 'Purchase',
      stages: STAGES,
    });
    assert.equal(tpl.stages.length, 3);
    assert.equal(tpl.stages[0]?.key, 'submit');
  });

  it('rejects templates with fewer than 2 stages', async () => {
    const { service } = createService();
    await assert.rejects(
      () =>
        service.createTemplate({
          name: 'Bad',
          stages: [STAGES[0]],
        }),
      (err: unknown) => errorPayload(err).code === 'VALIDATION_ERROR',
    );
  });

  it('starts an instance and notifies first stage assignees', async () => {
    const { service, notifications } = createService();
    await service.createTemplate({ name: 'Purchase', stages: STAGES });
    const inst = await service.startInstance(ADMIN_ID, {
      templateId: TEMPLATE_ID,
      linkedEntityType: 'Property',
      linkedEntityId: PROPERTY_ID,
    });
    assert.equal(inst.currentStage, 'submit');
    assert.equal(inst.status, 'InProgress');
    assert.ok(notifications.some((n) => n.userId === STAFF_ID));
  });

  it('forbids advance by non-assignee', async () => {
    const { service } = createService();
    await service.createTemplate({ name: 'Purchase', stages: STAGES });
    await service.startInstance(ADMIN_ID, {
      templateId: TEMPLATE_ID,
      linkedEntityType: 'Property',
      linkedEntityId: PROPERTY_ID,
    });
    await assert.rejects(
      () =>
        service.advance(
          INSTANCE_ID,
          { userId: MANAGER_ID, roleCode: 'manager' },
          {},
        ),
      (err: unknown) => err instanceof ForbiddenException,
    );
  });

  it('advances to next stage and notifies managers', async () => {
    const { service, notifications } = createService();
    await service.createTemplate({ name: 'Purchase', stages: STAGES });
    await service.startInstance(ADMIN_ID, {
      templateId: TEMPLATE_ID,
      linkedEntityType: 'Property',
      linkedEntityId: PROPERTY_ID,
    });
    const advanced = await service.advance(
      INSTANCE_ID,
      { userId: STAFF_ID, roleCode: 'staff' },
      { comment: 'ready' },
    );
    assert.equal(advanced.currentStage, 'manager_review');
    assert.ok(
      notifications.some(
        (n) =>
          n.userId === MANAGER_ID &&
          n.linkedEntityId === INSTANCE_ID,
      ),
    );
    const got = await service.getInstance(INSTANCE_ID);
    assert.ok((got.transitions?.length ?? 0) >= 2);
  });

  it('rejects INVALID_TRANSITION when rejecting to same/future stage', async () => {
    const { service } = createService();
    await service.createTemplate({ name: 'Purchase', stages: STAGES });
    await service.startInstance(ADMIN_ID, {
      templateId: TEMPLATE_ID,
      linkedEntityType: 'Property',
      linkedEntityId: PROPERTY_ID,
    });
    await service.advance(
      INSTANCE_ID,
      { userId: STAFF_ID, roleCode: 'staff' },
      {},
    );
    await assert.rejects(
      () =>
        service.reject(
          INSTANCE_ID,
          { userId: MANAGER_ID, roleCode: 'manager' },
          { toStageKey: 'manager_review' },
        ),
      (err: unknown) => {
        assert.ok(err instanceof BadRequestException);
        return errorPayload(err).code === 'INVALID_TRANSITION';
      },
    );
  });

  it('rejects back to prior stage', async () => {
    const { service } = createService();
    await service.createTemplate({ name: 'Purchase', stages: STAGES });
    await service.startInstance(ADMIN_ID, {
      templateId: TEMPLATE_ID,
      linkedEntityType: 'Property',
      linkedEntityId: PROPERTY_ID,
    });
    await service.advance(
      INSTANCE_ID,
      { userId: STAFF_ID, roleCode: 'staff' },
      {},
    );
    const rejected = await service.reject(
      INSTANCE_ID,
      { userId: MANAGER_ID, roleCode: 'manager' },
      { toStageKey: 'submit', comment: 'fix docs' },
    );
    assert.equal(rejected.currentStage, 'submit');
  });

  it('approves when advancing from last stage', async () => {
    const { service } = createService();
    await service.createTemplate({ name: 'Purchase', stages: STAGES });
    await service.startInstance(ADMIN_ID, {
      templateId: TEMPLATE_ID,
      linkedEntityType: 'Property',
      linkedEntityId: PROPERTY_ID,
    });
    await service.advance(
      INSTANCE_ID,
      { userId: STAFF_ID, roleCode: 'staff' },
      {},
    );
    await service.advance(
      INSTANCE_ID,
      { userId: MANAGER_ID, roleCode: 'manager' },
      {},
    );
    const done = await service.advance(
      INSTANCE_ID,
      { userId: ADMIN_ID, roleCode: 'admin' },
      {},
    );
    assert.equal(done.status, 'Approved');
  });
});
