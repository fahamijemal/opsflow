import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException } from '@nestjs/common';
import { ExecutiveService } from './executive.service';

function addUtcDays(d: Date, days: number): Date {
  const next = new Date(d);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function subtractBusinessDays(from: Date, businessDays: number): Date {
  let cursor = new Date(from);
  let remaining = businessDays;
  while (remaining > 0) {
    cursor = addUtcDays(cursor, -1);
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      remaining -= 1;
    }
  }
  return cursor;
}

type WorkflowRow = {
  id: string;
  currentStage: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  template: { name: string };
  transitions: { toStage: string; createdAt: Date }[];
};

type PropertyRow = {
  id: string;
  name: string;
  status: string;
  updatedAt: Date;
  archivedAt: Date | null;
};

type NoteRow = {
  id: string;
  linkedEntityType: string;
  linkedEntityId: string;
  authorId: string;
  note: string;
  createdAt: Date;
  author: { displayName: string };
};

function createService(opts?: {
  workflows?: WorkflowRow[];
  properties?: PropertyRow[];
  clients?: { id: string }[];
  documents?: { id: string }[];
  notes?: NoteRow[];
}) {
  const workflows = opts?.workflows ?? [];
  const properties = opts?.properties ?? [];
  const clients = opts?.clients ?? [];
  const documents = opts?.documents ?? [];
  const notes = opts?.notes ?? [];

  const prisma = {
    property: {
      count: async (args?: { where?: Record<string, unknown> }) => {
        let rows = properties.filter((p) => p.archivedAt === null);
        const where = args?.where as
          | { archivedAt?: null; status?: string }
          | undefined;
        if (where?.status) {
          rows = rows.filter((p) => p.status === where.status);
        }
        return rows.length;
      },
      findMany: async (args?: { where?: Record<string, unknown> }) => {
        let rows = properties.filter((p) => p.archivedAt === null);
        const where = args?.where as { status?: string } | undefined;
        if (where?.status) {
          rows = rows.filter((p) => p.status === where.status);
        }
        return rows;
      },
      findUnique: async ({ where }: { where: { id: string } }) =>
        properties.find((p) => p.id === where.id) ?? null,
    },
    client: {
      count: async (args?: { where?: { status?: string } }) => {
        if (args?.where?.status) {
          return 0;
        }
        return clients.length;
      },
      findUnique: async ({ where }: { where: { id: string } }) =>
        clients.find((c) => c.id === where.id) ?? null,
    },
    workflowInstance: {
      count: async (args?: { where?: { status?: string } }) => {
        if (args?.where?.status) {
          return workflows.filter((w) => w.status === args.where?.status).length;
        }
        return workflows.length;
      },
      findMany: async (args?: { where?: { status?: string } }) => {
        let rows = workflows;
        if (args?.where?.status) {
          rows = rows.filter((w) => w.status === args.where?.status);
        }
        return rows;
      },
      findUnique: async ({ where }: { where: { id: string } }) =>
        workflows.find((w) => w.id === where.id) ?? null,
    },
    document: {
      count: async () => documents.length,
      findUnique: async ({ where }: { where: { id: string } }) =>
        documents.find((d) => d.id === where.id) ?? null,
    },
    executiveNote: {
      findMany: async ({
        where,
      }: {
        where: { linkedEntityType: string; linkedEntityId: string };
      }) =>
        notes
          .filter(
            (n) =>
              n.linkedEntityType === where.linkedEntityType &&
              n.linkedEntityId === where.linkedEntityId,
          )
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
      create: async ({
        data,
      }: {
        data: {
          linkedEntityType: string;
          linkedEntityId: string;
          authorId: string;
          note: string;
        };
      }) => {
        const row: NoteRow = {
          id: 'note-1',
          linkedEntityType: data.linkedEntityType,
          linkedEntityId: data.linkedEntityId,
          authorId: data.authorId,
          note: data.note,
          createdAt: new Date('2026-03-01T12:00:00.000Z'),
          author: { displayName: 'CEO Admin' },
        };
        notes.push(row);
        return row;
      },
    },
  };

  return new ExecutiveService(prisma as never);
}

describe('ExecutiveService', () => {
  it('aggregates executive summary KPIs and flagged counts', async () => {
    const now = new Date();
    const stalledSince = subtractBusinessDays(now, 7);
    const maintenanceSince = addUtcDays(now, -12);

    const service = createService({
      properties: [
        {
          id: 'prop-1',
          name: 'Tower A',
          status: 'Occupied',
          updatedAt: now,
          archivedAt: null,
        },
        {
          id: 'prop-2',
          name: 'Tower B',
          status: 'Under Maintenance',
          updatedAt: maintenanceSince,
          archivedAt: null,
        },
      ],
      clients: [{ id: 'c1' }, { id: 'c2' }],
      workflows: [
        {
          id: 'wf-1',
          currentStage: 'review',
          status: 'InProgress',
          createdAt: stalledSince,
          updatedAt: now,
          template: { name: 'Lease Approval' },
          transitions: [],
        },
      ],
      documents: [{ id: 'd1' }],
    });

    const summary = await service.getSummary();

    assert.equal(summary.properties.total, 2);
    assert.equal(summary.properties.occupied, 1);
    assert.equal(summary.properties.underMaintenance, 1);
    assert.equal(summary.clients.total, 2);
    assert.equal(summary.workflows.open, 1);
    assert.equal(summary.documents.total, 1);
    assert.equal(summary.flagged.stalledWorkflows, 1);
    assert.equal(summary.flagged.overdueMaintenance, 1);
    assert.equal(summary.flagged.total, 2);
  });

  it('flags stalled workflows after more than 5 business days in stage', async () => {
    const now = new Date('2026-03-10T12:00:00.000Z');
    const since = subtractBusinessDays(now, 7);

    const service = createService({
      workflows: [
        {
          id: 'wf-stalled',
          currentStage: 'legal',
          status: 'InProgress',
          createdAt: since,
          updatedAt: now,
          template: { name: 'Contract Review' },
          transitions: [
            { toStage: 'legal', createdAt: since },
          ],
        },
        {
          id: 'wf-fresh',
          currentStage: 'intake',
          status: 'InProgress',
          createdAt: subtractBusinessDays(now, 3),
          updatedAt: now,
          template: { name: 'Onboarding' },
          transitions: [],
        },
      ],
    });

    const realNow = Date;
    global.Date = class extends Date {
      constructor(...args: ConstructorParameters<typeof Date>) {
        if (args.length === 0) {
          super(now.getTime());
        } else {
          super(...args);
        }
      }
      static now() {
        return now.getTime();
      }
    } as DateConstructor;

    try {
      const flags = await service.getFlags();
      assert.equal(flags.length, 1);
      assert.equal(flags[0]?.flagType, 'stalled_workflow');
      assert.equal(flags[0]?.linkedEntityId, 'wf-stalled');
      assert.ok((flags[0]?.daysInState ?? 0) > 5);
    } finally {
      global.Date = realNow;
    }
  });

  it('flags properties under maintenance for more than 10 calendar days', async () => {
    const now = new Date('2026-03-10T12:00:00.000Z');
    const service = createService({
      properties: [
        {
          id: 'prop-overdue',
          name: 'Warehouse',
          status: 'Under Maintenance',
          updatedAt: addUtcDays(now, -11),
          archivedAt: null,
        },
        {
          id: 'prop-recent',
          name: 'Office',
          status: 'Under Maintenance',
          updatedAt: addUtcDays(now, -5),
          archivedAt: null,
        },
      ],
    });

    const realNow = Date;
    global.Date = class extends Date {
      constructor(...args: ConstructorParameters<typeof Date>) {
        if (args.length === 0) {
          super(now.getTime());
        } else {
          super(...args);
        }
      }
      static now() {
        return now.getTime();
      }
    } as DateConstructor;

    try {
      const flags = await service.getFlags();
      assert.equal(flags.length, 1);
      assert.equal(flags[0]?.flagType, 'overdue_maintenance');
      assert.equal(flags[0]?.linkedEntityId, 'prop-overdue');
    } finally {
      global.Date = realNow;
    }
  });

  it('creates and lists executive notes newest-first', async () => {
    const propertyId = '22222222-2222-4222-8222-222222222222';
    const service = createService({
      properties: [
        {
          id: propertyId,
          name: 'Tower A',
          status: 'Under Maintenance',
          updatedAt: new Date(),
          archivedAt: null,
        },
      ],
      notes: [
        {
          id: 'n2',
          linkedEntityType: 'Property',
          linkedEntityId: propertyId,
          authorId: 'u1',
          note: 'Newer note',
          createdAt: new Date('2026-03-02T12:00:00.000Z'),
          author: { displayName: 'CEO Admin' },
        },
        {
          id: 'n1',
          linkedEntityType: 'Property',
          linkedEntityId: propertyId,
          authorId: 'u1',
          note: 'Older note',
          createdAt: new Date('2026-03-01T12:00:00.000Z'),
          author: { displayName: 'CEO Admin' },
        },
      ],
    });

    const listed = await service.listNotes('Property', propertyId);
    assert.equal(listed.length, 2);
    assert.equal(listed[0]?.note, 'Newer note');

    const created = await service.createNote('u1', {
      linkedEntityType: 'Property',
      linkedEntityId: propertyId,
      note: 'Approve expedited repair',
    });
    assert.equal(created.note, 'Approve expedited repair');
    assert.equal(created.authorName, 'CEO Admin');
  });

  it('rejects empty executive notes', async () => {
    const propertyId = '22222222-2222-4222-8222-222222222222';
    const service = createService({
      properties: [
        {
          id: propertyId,
          name: 'Tower A',
          status: 'Available',
          updatedAt: new Date(),
          archivedAt: null,
        },
      ],
    });

    await assert.rejects(
      () =>
        service.createNote('u1', {
          linkedEntityType: 'Property',
          linkedEntityId: propertyId,
          note: '   ',
        }),
      (err: unknown) => err instanceof BadRequestException,
    );
  });
});
