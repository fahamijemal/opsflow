import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';

type WorkflowRow = {
  createdAt: Date;
  updatedAt: Date;
  status: string;
};

function addUtcDays(d: Date, days: number): Date {
  const next = new Date(d);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function startOfUtcDay(d: Date): Date {
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
}

function utcDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

type OccupancyRow = {
  startDate: Date;
  endDate: Date | null;
  notes: string | null;
  property: { id: string; name: string; status: string };
  client: { id: string; name: string };
};

type ContactLogRow = {
  type: string;
  notes: string;
  createdAt: Date;
  client: { id: string; name: string; status: string };
  author: { displayName: string };
};

function createService(opts?: {
  workflowInstances?: WorkflowRow[];
  occupancyRecords?: OccupancyRow[];
  contactLogs?: ContactLogRow[];
}) {
  const properties = [
    { status: 'Available', archivedAt: null },
    { status: 'Available', archivedAt: null },
    { status: 'Occupied', archivedAt: null },
    { status: 'Decommissioned', archivedAt: new Date() },
  ];
  const clients = [
    { status: 'Active' },
    { status: 'Active' },
    { status: 'Lead' },
  ];
  const workflows = [
    { status: 'InProgress' },
    { status: 'Approved' },
    { status: 'InProgress' },
  ];
  const documents = [{ id: '1' }, { id: '2' }, { id: '3' }];
  const workflowInstances = opts?.workflowInstances ?? [];
  const occupancyRecords = opts?.occupancyRecords ?? [];
  const contactLogs = opts?.contactLogs ?? [];

  const prisma = {
    property: {
      groupBy: async ({
        where,
      }: {
        where: { archivedAt: null };
      }) => {
        const active = properties.filter((p) => p.archivedAt === where.archivedAt);
        const map = new Map<string, number>();
        for (const p of active) {
          map.set(p.status, (map.get(p.status) ?? 0) + 1);
        }
        return [...map.entries()].map(([status, count]) => ({
          status,
          _count: { _all: count },
        }));
      },
      count: async (args?: { where?: { archivedAt: null } }) => {
        const where = args?.where;
        if (where?.archivedAt === null) {
          return properties.filter((p) => p.archivedAt === null).length;
        }
        return properties.length;
      },
    },
    client: {
      count: async (args?: { where?: { status: string } }) => {
        const where = args?.where;
        if (where?.status) {
          return clients.filter((c) => c.status === where.status).length;
        }
        return clients.length;
      },
    },
    workflowInstance: {
      count: async (args?: { where?: { status: string } }) => {
        const where = args?.where;
        if (where?.status) {
          return workflows.filter((w) => w.status === where.status).length;
        }
        return workflows.length;
      },
      findMany: async () => workflowInstances,
    },
    document: {
      count: async () => documents.length,
    },
    occupancyRecord: {
      findMany: async () => occupancyRecords,
    },
    contactLog: {
      findMany: async ({
        where,
      }: {
        where?: {
          type?: string;
          createdAt?: { gte: Date; lte: Date };
        };
      } = {}) => {
        let rows = contactLogs;
        if (where?.type) {
          rows = rows.filter((row) => row.type === where.type);
        }
        if (where?.createdAt) {
          rows = rows.filter(
            (row) =>
              row.createdAt >= where.createdAt!.gte &&
              row.createdAt <= where.createdAt!.lte,
          );
        }
        return rows;
      },
    },
  };

  return new AnalyticsService(prisma as never);
}

describe('AnalyticsService', () => {
  it('aggregates overview KPIs from operational tables', async () => {
    const service = createService();
    const overview = await service.getOverview();

    assert.equal(overview.properties.total, 3);
    assert.equal(
      overview.properties.byStatus.find((s) => s.status === 'Available')?.count,
      2,
    );
    assert.equal(
      overview.properties.byStatus.find((s) => s.status === 'Occupied')?.count,
      1,
    );
    assert.equal(
      overview.properties.byStatus.find((s) => s.status === 'Under Maintenance')
        ?.count,
      0,
    );
    assert.equal(overview.clients.total, 3);
    assert.equal(overview.clients.active, 2);
    assert.equal(overview.workflows.total, 3);
    assert.equal(overview.workflows.open, 2);
    assert.equal(overview.documents.total, 3);
    assert.ok(overview.generatedAt);
  });

  it('buckets workflow completion rate by day', async () => {
    const today = startOfUtcDay(new Date());
    const yesterday = addUtcDays(today, -1);
    const service = createService({
      workflowInstances: [
        {
          createdAt: yesterday,
          updatedAt: yesterday,
          status: 'InProgress',
        },
        {
          createdAt: yesterday,
          updatedAt: today,
          status: 'Approved',
        },
        { createdAt: today, updatedAt: today, status: 'InProgress' },
      ],
    });

    const result = await service.getWorkflowCompletionRate('30');
    const yKey = utcDateKey(yesterday);
    const tKey = utcDateKey(today);
    const yPoint = result.points.find((p) => p.date === yKey);
    const tPoint = result.points.find((p) => p.date === tKey);

    assert.equal(result.days, 30);
    assert.equal(yPoint?.started, 2);
    assert.equal(yPoint?.completed, 0);
    assert.equal(yPoint?.rate, 0);
    assert.equal(tPoint?.started, 1);
    assert.equal(tPoint?.completed, 1);
    assert.equal(tPoint?.rate, 1);
    assert.equal(result.summary.started, 3);
    assert.equal(result.summary.completed, 1);
    assert.equal(result.summary.rate, 1 / 3);
    assert.ok(result.from);
    assert.ok(result.to);
  });

  it('buckets workflow completion rate for a custom from/to window', async () => {
    const service = createService({
      workflowInstances: [
        {
          createdAt: new Date('2026-02-01T12:00:00.000Z'),
          updatedAt: new Date('2026-02-01T12:00:00.000Z'),
          status: 'InProgress',
        },
        {
          createdAt: new Date('2026-02-02T12:00:00.000Z'),
          updatedAt: new Date('2026-02-03T12:00:00.000Z'),
          status: 'Approved',
        },
      ],
    });

    const result = await service.getWorkflowCompletionRate(
      undefined,
      '2026-02-01',
      '2026-02-03',
    );

    assert.equal(result.from, '2026-02-01');
    assert.equal(result.to, '2026-02-03');
    assert.equal(result.points.length, 3);
    assert.equal(result.points[0]?.started, 1);
    assert.equal(result.points[1]?.started, 1);
    assert.equal(result.points[2]?.completed, 1);
    assert.equal(result.summary.started, 2);
    assert.equal(result.summary.completed, 1);
  });

  it('rejects partial date range for completion rate', async () => {
    const service = createService();
    await assert.rejects(
      () => service.getWorkflowCompletionRate(undefined, '2026-02-01', undefined),
      (err: unknown) => err instanceof BadRequestException,
    );
  });

  it('rejects invalid days for completion rate', async () => {
    const service = createService();
    await assert.rejects(
      () => service.getWorkflowCompletionRate('7'),
      (err: unknown) => err instanceof BadRequestException,
    );
  });

  it('exports property-occupancy CSV with header and rows', async () => {
    const service = createService({
      occupancyRecords: [
        {
          startDate: new Date('2026-01-15'),
          endDate: null,
          notes: 'Long-term lease',
          property: {
            id: 'prop-1',
            name: 'Tower A',
            status: 'Occupied',
          },
          client: { id: 'client-1', name: 'Acme Corp' },
        },
        {
          startDate: new Date('2025-06-01'),
          endDate: new Date('2025-12-31'),
          notes: null,
          property: {
            id: 'prop-2',
            name: 'Tower B',
            status: 'Available',
          },
          client: { id: 'client-2', name: 'Beta LLC' },
        },
      ],
    });

    const { body, filename } = await service.exportReport('property-occupancy');

    assert.equal(filename, 'property-occupancy.csv');
    assert.ok(body.startsWith('\uFEFF'));
    const lines = body.slice(1).split('\r\n');
    assert.equal(lines.length, 3);
    assert.equal(
      lines[0],
      'propertyId,propertyName,propertyStatus,clientId,clientName,startDate,endDate,notes',
    );
    assert.match(lines[1]!, /prop-1,Tower A,Occupied,client-1,Acme Corp,2026-01-15,,Long-term lease/);
    assert.match(lines[2]!, /prop-2,Tower B,Available,client-2,Beta LLC,2025-06-01,2025-12-31,/);
  });

  it('exports client-activity CSV with header and rows', async () => {
    const createdAt = new Date('2026-02-10T14:30:00.000Z');
    const service = createService({
      contactLogs: [
        {
          type: 'call',
          notes: 'Follow-up on lease renewal',
          createdAt,
          client: {
            id: 'client-1',
            name: 'Acme Corp',
            status: 'Active',
          },
          author: { displayName: 'Jane Manager' },
        },
      ],
    });

    const { body, filename } = await service.exportReport('client-activity');

    assert.equal(filename, 'client-activity.csv');
    assert.ok(body.startsWith('\uFEFF'));
    const lines = body.slice(1).split('\r\n');
    assert.equal(lines.length, 2);
    assert.equal(
      lines[0],
      'clientId,clientName,clientStatus,logType,notes,createdBy,createdAt',
    );
    assert.equal(
      lines[1],
      'client-1,Acme Corp,Active,call,Follow-up on lease renewal,Jane Manager,2026-02-10T14:30:00.000Z',
    );
  });

  it('rejects invalid reportType for export', async () => {
    const service = createService();
    await assert.rejects(
      () => service.exportReport('invalid'),
      (err: unknown) => err instanceof BadRequestException,
    );
  });

  it('filters property-occupancy export by date and propertyStatus', async () => {
    const service = createService({
      occupancyRecords: [
        {
          startDate: new Date('2026-01-01'),
          endDate: null,
          notes: '',
          property: {
            id: 'prop-1',
            name: 'Tower A',
            status: 'Occupied',
          },
          client: { id: 'client-1', name: 'Acme Corp' },
        },
        {
          startDate: new Date('2025-01-01'),
          endDate: new Date('2025-06-01'),
          notes: '',
          property: {
            id: 'prop-2',
            name: 'Tower B',
            status: 'Available',
          },
          client: { id: 'client-2', name: 'Beta LLC' },
        },
      ],
    });

    const { body } = await service.exportReport(
      'property-occupancy',
      '2026-01-01',
      '2026-12-31',
      'Occupied',
    );

    const lines = body.slice(1).split('\r\n');
    assert.equal(lines.length, 2);
    assert.match(lines[1]!, /prop-1,Tower A,Occupied/);
  });

  it('filters client-activity export by date and logType', async () => {
    const service = createService({
      contactLogs: [
        {
          type: 'call',
          notes: 'Call notes',
          createdAt: new Date('2026-03-01T10:00:00.000Z'),
          client: {
            id: 'client-1',
            name: 'Acme Corp',
            status: 'Active',
          },
          author: { displayName: 'Jane Manager' },
        },
        {
          type: 'email',
          notes: 'Email notes',
          createdAt: new Date('2026-03-02T10:00:00.000Z'),
          client: {
            id: 'client-2',
            name: 'Beta LLC',
            status: 'Lead',
          },
          author: { displayName: 'Jane Manager' },
        },
      ],
    });

    const { body } = await service.exportReport(
      'client-activity',
      '2026-03-01',
      '2026-03-01',
      undefined,
      'call',
    );

    const lines = body.slice(1).split('\r\n');
    assert.equal(lines.length, 2);
    assert.match(lines[1]!, /,call,Call notes,/);
  });

  it('aggregates property occupancy analytics with overlap rules', async () => {
    const service = createService({
      occupancyRecords: [
        {
          startDate: new Date('2026-01-01'),
          endDate: new Date('2026-01-31'),
          notes: '',
          property: {
            id: 'prop-1',
            name: 'Tower A',
            status: 'Occupied',
          },
          client: { id: 'client-1', name: 'Acme Corp' },
        },
        {
          startDate: new Date('2026-02-01'),
          endDate: null,
          notes: '',
          property: {
            id: 'prop-2',
            name: 'Tower B',
            status: 'Available',
          },
          client: { id: 'client-2', name: 'Beta LLC' },
        },
        {
          startDate: new Date('2025-01-01'),
          endDate: new Date('2025-12-31'),
          notes: '',
          property: {
            id: 'prop-3',
            name: 'Tower C',
            status: 'Occupied',
          },
          client: { id: 'client-3', name: 'Gamma Inc' },
        },
      ],
    });

    const result = await service.getPropertyOccupancyAnalytics(
      '2026-01-15',
      '2026-02-15',
    );

    assert.equal(result.from, '2026-01-15');
    assert.equal(result.to, '2026-02-15');
    assert.equal(result.totalRecords, 2);
    assert.equal(result.startedInRange, 1);
    assert.equal(result.endedInRange, 1);
    assert.equal(
      result.byPropertyStatus.find((s) => s.status === 'Occupied')?.count,
      1,
    );
    assert.equal(
      result.byPropertyStatus.find((s) => s.status === 'Available')?.count,
      1,
    );
  });
});
