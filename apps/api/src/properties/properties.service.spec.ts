import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PropertiesService } from './properties.service';

const PROP_ID = '11111111-1111-4111-8111-111111111111';
const PROP_ID_2 = '11111111-1111-4111-8111-111111111112';
const PROP_ID_3 = '11111111-1111-4111-8111-111111111113';
const MAINT_ID = '22222222-2222-4222-8222-222222222221';
const MAINT_ID_2 = '22222222-2222-4222-8222-222222222222';

function errorPayload(err: unknown): { code?: string; message?: string } {
  assert.ok(err instanceof HttpException);
  const body = err.getResponse() as {
    error?: { code?: string; message?: string };
  };
  return body.error ?? {};
}

type PropRow = {
  id: string;
  name: string;
  address: string;
  type: string;
  size: Prisma.Decimal;
  status: string;
  statusBeforeMaintenance: string | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type MaintRow = {
  id: string;
  propertyId: string;
  description: string;
  status: string;
  priority: string;
  assignedTo: string | null;
  createdAt: Date;
  resolvedAt: Date | null;
};

type Where = {
  archivedAt?: null;
  status?: string | { in: string[] };
  type?: { equals: string; mode: 'insensitive' };
  name?: { contains: string; mode: 'insensitive' };
  createdAt?: { gte?: Date; lte?: Date };
  propertyId?: string;
};

function matchesProp(row: PropRow, where: Where): boolean {
  if (where.archivedAt === null && row.archivedAt !== null) return false;
  if (typeof where.status === 'string' && row.status !== where.status) {
    return false;
  }
  if (
    where.type &&
    row.type.toLowerCase() !== where.type.equals.toLowerCase()
  ) {
    return false;
  }
  if (
    where.name &&
    !row.name.toLowerCase().includes(where.name.contains.toLowerCase())
  ) {
    return false;
  }
  if (where.createdAt?.gte && row.createdAt < where.createdAt.gte) return false;
  if (where.createdAt?.lte && row.createdAt > where.createdAt.lte) return false;
  return true;
}

function matchesMaint(row: MaintRow, where: Where): boolean {
  if (where.propertyId && row.propertyId !== where.propertyId) return false;
  if (typeof where.status === 'string' && row.status !== where.status) {
    return false;
  }
  if (
    where.status &&
    typeof where.status === 'object' &&
    'in' in where.status &&
    !where.status.in.includes(row.status)
  ) {
    return false;
  }
  return true;
}

function createService(seedProps: PropRow[] = [], seedMaint: MaintRow[] = []) {
  const rows: PropRow[] = seedProps.map((r) => ({ ...r }));
  const maints: MaintRow[] = seedMaint.map((r) => ({ ...r }));
  let propSeq = 0;
  let maintSeq = 0;

  const propertyApi = {
    count: async ({ where }: { where: Where }) =>
      rows.filter((r) => matchesProp(r, where)).length,
    findMany: async ({
      where,
      orderBy,
      skip,
      take,
    }: {
      where: Where;
      orderBy: Record<string, 'asc' | 'desc'>;
      skip: number;
      take: number;
    }) => {
      let list = rows.filter((r) => matchesProp(r, where));
      const [[field, dir]] = Object.entries(orderBy);
      list = [...list].sort((a, b) => {
        const av = a[field as keyof PropRow];
        const bv = b[field as keyof PropRow];
        let cmp = 0;
        if (av instanceof Date && bv instanceof Date) {
          cmp = av.getTime() - bv.getTime();
        } else if (
          av instanceof Prisma.Decimal &&
          bv instanceof Prisma.Decimal
        ) {
          cmp = Number(av) - Number(bv);
        } else {
          cmp = String(av ?? '').localeCompare(String(bv ?? ''));
        }
        return dir === 'asc' ? cmp : -cmp;
      });
      return list.slice(skip, skip + take);
    },
    findUnique: async ({
      where,
      include,
    }: {
      where: { id: string };
      include?: {
        maintenanceRequests?: { orderBy: { createdAt: 'desc' } };
        occupancyRecords?: unknown;
      };
    }) => {
      const row = rows.find((r) => r.id === where.id);
      if (!row) return null;
      if (include?.maintenanceRequests || include?.occupancyRecords) {
        const maintenanceRequests = maints
          .filter((m) => m.propertyId === row.id)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        return { ...row, maintenanceRequests, occupancyRecords: [] };
      }
      return row;
    },
    create: async ({
      data,
    }: {
      data: {
        name: string;
        address: string;
        type: string;
        size: Prisma.Decimal;
        status: string;
      };
    }) => {
      const now = new Date(Date.UTC(2026, 7, 13, 12, 0, propSeq));
      propSeq += 1;
      const ids = [PROP_ID, PROP_ID_2, PROP_ID_3];
      const row: PropRow = {
        id: ids[propSeq - 1] ?? `00000000-0000-4000-8000-${String(propSeq).padStart(12, '0')}`,
        name: data.name,
        address: data.address,
        type: data.type,
        size: data.size,
        status: data.status,
        statusBeforeMaintenance: null,
        archivedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      rows.push(row);
      return row;
    },
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Partial<{
        name: string;
        address: string;
        type: string;
        size: Prisma.Decimal;
        status: string;
        statusBeforeMaintenance: string | null;
        archivedAt: Date;
      }>;
    }) => {
      const idx = rows.findIndex((r) => r.id === where.id);
      if (idx < 0) throw new Error('missing');
      const next: PropRow = {
        ...rows[idx],
        ...data,
        updatedAt: new Date(),
      };
      rows[idx] = next;
      return next;
    },
  };

  const maintenanceApi = {
    count: async ({ where }: { where: Where }) =>
      maints.filter((m) => matchesMaint(m, where)).length,
    findUnique: async ({ where }: { where: { id: string } }) =>
      maints.find((m) => m.id === where.id) ?? null,
    create: async ({
      data,
    }: {
      data: {
        propertyId: string;
        description: string;
        status: string;
        priority: string;
        assignedTo: string | null;
        resolvedAt: Date | null;
      };
    }) => {
      maintSeq += 1;
      const ids = [MAINT_ID, MAINT_ID_2];
      const row: MaintRow = {
        id: ids[maintSeq - 1] ?? `33333333-3333-4333-8333-${String(maintSeq).padStart(12, '0')}`,
        propertyId: data.propertyId,
        description: data.description,
        status: data.status,
        priority: data.priority,
        assignedTo: data.assignedTo,
        createdAt: new Date(),
        resolvedAt: data.resolvedAt,
      };
      maints.push(row);
      return row;
    },
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: {
        description?: string;
        status?: string;
        priority?: string;
        resolvedAt?: Date | null;
        assignee?: { connect?: { id: string }; disconnect?: boolean };
      };
    }) => {
      const idx = maints.findIndex((m) => m.id === where.id);
      if (idx < 0) throw new Error('missing');
      const current = maints[idx];
      let assignedTo = current.assignedTo;
      if (data.assignee?.connect) assignedTo = data.assignee.connect.id;
      if (data.assignee?.disconnect) assignedTo = null;
      const next: MaintRow = {
        ...current,
        description: data.description ?? current.description,
        status: data.status ?? current.status,
        priority: data.priority ?? current.priority,
        assignedTo,
        resolvedAt:
          data.resolvedAt !== undefined ? data.resolvedAt : current.resolvedAt,
      };
      maints[idx] = next;
      return next;
    },
  };

  const db = {
    property: propertyApi,
    maintenanceRequest: maintenanceApi,
    occupancyRecord: {
      count: async () => 0,
    },
    user: {
      findUnique: async () => null,
    },
  };

  const prisma = {
    ...db,
    $transaction: async (
      arg: Promise<unknown>[] | ((tx: typeof db) => Promise<unknown>),
    ) => {
      if (typeof arg === 'function') {
        return arg(db);
      }
      return Promise.all(arg);
    },
  };

  return {
    service: new PropertiesService(prisma as never),
    rows,
    maints,
  };
}

describe('PropertiesService', () => {
  it('creates with default Available status and lists it', async () => {
    const { service } = createService();
    const created = await service.create({
      name: 'HQ A',
      address: '1 Main',
      type: 'Office',
      size: 100,
    });
    assert.equal(created.status, 'Available');
    assert.equal(created.statusBeforeMaintenance, null);
    const list = await service.list(1, 20);
    assert.equal(list.meta.total, 1);
  });

  it('rejects invalid status on create', async () => {
    const { service } = createService();
    await assert.rejects(
      () =>
        service.create({
          name: 'X',
          address: 'Y',
          type: 'Z',
          size: 1,
          status: 'Broken',
        }),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
  });

  it('patches status and rejects empty update', async () => {
    const { service } = createService();
    const created = await service.create({
      name: 'HQ A',
      address: '1 Main',
      type: 'Office',
      size: 100,
    });
    const updated = await service.update(created.id, {
      status: 'Occupied',
      name: 'HQ B',
    });
    assert.equal(updated.status, 'Occupied');
    await assert.rejects(
      () => service.update(created.id, {}),
      (err: unknown) => errorPayload(err).code === 'VALIDATION_ERROR',
    );
  });

  it('archives and hides from list; getById still works', async () => {
    const { service } = createService();
    const created = await service.create({
      name: 'HQ A',
      address: '1 Main',
      type: 'Office',
      size: 50,
    });
    const archived = await service.archive(created.id);
    assert.ok(archived.archivedAt);
    assert.equal((await service.list(1, 20)).meta.total, 0);
    assert.ok((await service.getById(created.id)).archivedAt);
  });

  it('getById throws PROPERTY_NOT_FOUND', async () => {
    const { service } = createService();
    await assert.rejects(
      () => service.getById(PROP_ID),
      (err: unknown) => {
        assert.ok(err instanceof NotFoundException);
        assert.equal(errorPayload(err).code, 'PROPERTY_NOT_FOUND');
        return true;
      },
    );
  });

  it('rejects non-positive size', async () => {
    const { service } = createService();
    await assert.rejects(
      () =>
        service.create({
          name: 'HQ A',
          address: '1 Main',
          type: 'Office',
          size: 0,
        }),
      (err: unknown) => errorPayload(err).code === 'VALIDATION_ERROR',
    );
  });

  it('filters by status and rejects invalid status filter', async () => {
    const { service } = createService();
    await service.create({
      name: 'Open',
      address: '1',
      type: 'Office',
      size: 10,
      status: 'Available',
    });
    await service.create({
      name: 'Busy',
      address: '2',
      type: 'Office',
      size: 10,
      status: 'Occupied',
    });
    const available = await service.list(1, 20, { status: 'Available' });
    assert.equal(available.meta.total, 1);
    await assert.rejects(
      () => service.list(1, 20, { status: 'Nope' }),
      (err: unknown) => errorPayload(err).code === 'VALIDATION_ERROR',
    );
  });

  it('searches by name and filters by type case-insensitively', async () => {
    const { service } = createService();
    await service.create({
      name: 'North Campus',
      address: '1',
      type: 'Office',
      size: 10,
    });
    await service.create({
      name: 'South Yard',
      address: '2',
      type: 'Warehouse',
      size: 20,
    });
    assert.equal((await service.list(1, 20, { q: 'campus' })).meta.total, 1);
    assert.equal(
      (await service.list(1, 20, { type: 'warehouse' })).data[0]?.type,
      'Warehouse',
    );
  });

  it('filters by created date bounds and sorts by name', async () => {
    const seed: PropRow[] = [
      {
        id: PROP_ID,
        name: 'Beta',
        address: 'a',
        type: 'Office',
        size: new Prisma.Decimal(1),
        status: 'Available',
        statusBeforeMaintenance: null,
        archivedAt: null,
        createdAt: new Date('2026-08-10T12:00:00.000Z'),
        updatedAt: new Date('2026-08-10T12:00:00.000Z'),
      },
      {
        id: PROP_ID_2,
        name: 'Alpha',
        address: 'b',
        type: 'Office',
        size: new Prisma.Decimal(2),
        status: 'Available',
        statusBeforeMaintenance: null,
        archivedAt: null,
        createdAt: new Date('2026-08-12T12:00:00.000Z'),
        updatedAt: new Date('2026-08-12T12:00:00.000Z'),
      },
      {
        id: PROP_ID_3,
        name: 'Gamma',
        address: 'c',
        type: 'Office',
        size: new Prisma.Decimal(3),
        status: 'Available',
        statusBeforeMaintenance: null,
        archivedAt: null,
        createdAt: new Date('2026-08-01T12:00:00.000Z'),
        updatedAt: new Date('2026-08-01T12:00:00.000Z'),
      },
    ];
    const { service } = createService(seed);
    assert.equal(
      (
        await service.list(1, 20, {
          createdFrom: '2026-08-10',
          createdTo: '2026-08-12',
        })
      ).meta.total,
      2,
    );
    const sorted = await service.list(1, 20, { sort: 'name', order: 'asc' });
    assert.deepEqual(
      sorted.data.map((r) => r.name),
      ['Alpha', 'Beta', 'Gamma'],
    );
  });

  it('create maintenance sets property Under Maintenance and stores prior status', async () => {
    const { service } = createService();
    const property = await service.create({
      name: 'HQ',
      address: '1',
      type: 'Office',
      size: 10,
      status: 'Occupied',
    });
    const maint = await service.createMaintenance(property.id, {
      description: 'Fix HVAC',
      priority: 'High',
    });
    assert.equal(maint.status, 'Open');
    assert.equal(maint.property?.status, 'Under Maintenance');
    assert.equal(maint.property?.statusBeforeMaintenance, 'Occupied');

    const got = await service.getById(property.id);
    assert.equal(got.status, 'Under Maintenance');
    assert.equal(got.maintenanceRequests?.length, 1);
  });

  it('resolving last open request restores prior status', async () => {
    const { service } = createService();
    const property = await service.create({
      name: 'HQ',
      address: '1',
      type: 'Office',
      size: 10,
      status: 'Available',
    });
    const maint = await service.createMaintenance(property.id, {
      description: 'Leak',
    });
    const resolved = await service.updateMaintenance(maint.id, {
      status: 'Resolved',
    });
    assert.equal(resolved.property?.status, 'Available');
    assert.equal(resolved.property?.statusBeforeMaintenance, null);
    assert.ok(resolved.resolvedAt);
  });

  it('resolving one of several open requests keeps Under Maintenance', async () => {
    const { service } = createService();
    const property = await service.create({
      name: 'HQ',
      address: '1',
      type: 'Office',
      size: 10,
    });
    const first = await service.createMaintenance(property.id, {
      description: 'One',
    });
    await service.createMaintenance(property.id, { description: 'Two' });
    const resolved = await service.updateMaintenance(first.id, {
      status: 'Resolved',
    });
    assert.equal(resolved.property?.status, 'Under Maintenance');
  });

  it('rejects maintenance on archived property', async () => {
    const { service } = createService();
    const property = await service.create({
      name: 'HQ',
      address: '1',
      type: 'Office',
      size: 10,
    });
    await service.archive(property.id);
    await assert.rejects(
      () =>
        service.createMaintenance(property.id, { description: 'Nope' }),
      (err: unknown) => {
        assert.ok(err instanceof BadRequestException);
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
  });
});


const CLIENT_ID = '77777777-7777-4777-8777-777777777777';
const OCC_ID = '88888888-8888-4888-8888-888888888881';

describe('PropertiesService occupancy', () => {
  function createOccService() {
    const props: PropRow[] = [];
    const maints: MaintRow[] = [];
    const clients = [
      {
        id: CLIENT_ID,
        name: 'Acme',
        email: 'acme@ex.com',
      },
    ];
    const occs: Array<{
      id: string;
      propertyId: string;
      clientId: string;
      startDate: Date;
      endDate: Date | null;
      notes: string | null;
      createdAt: Date;
    }> = [];
    let occSeq = 0;

    const db = {
      property: {
        findUnique: async ({ where }: { where: { id: string } }) =>
          props.find((p) => p.id === where.id) ?? null,
        update: async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<PropRow>;
        }) => {
          const idx = props.findIndex((p) => p.id === where.id);
          props[idx] = { ...props[idx], ...data, updatedAt: new Date() };
          return props[idx];
        },
        create: async ({
          data,
        }: {
          data: {
            name: string;
            address: string;
            type: string;
            size: import('@prisma/client').Prisma.Decimal;
            status: string;
          };
        }) => {
          const row: PropRow = {
            id: PROP_ID,
            name: data.name,
            address: data.address,
            type: data.type,
            size: data.size,
            status: data.status,
            statusBeforeMaintenance: null,
            archivedAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          props.push(row);
          return row;
        },
      },
      client: {
        findUnique: async ({ where }: { where: { id: string } }) =>
          clients.find((c) => c.id === where.id) ?? null,
      },
      maintenanceRequest: {
        count: async ({
          where,
        }: {
          where: { propertyId: string; status: { in: string[] } };
        }) =>
          maints.filter(
            (m) =>
              m.propertyId === where.propertyId &&
              where.status.in.includes(m.status),
          ).length,
      },
      occupancyRecord: {
        count: async ({
          where,
        }: {
          where: { propertyId: string; endDate: null };
        }) =>
          occs.filter(
            (o) => o.propertyId === where.propertyId && o.endDate === null,
          ).length,
        create: async ({
          data,
          include,
        }: {
          data: {
            propertyId: string;
            clientId: string;
            startDate: Date;
            endDate: Date | null;
            notes: string | null;
          };
          include?: { client: true };
        }) => {
          occSeq += 1;
          const row = {
            id: OCC_ID,
            ...data,
            createdAt: new Date(),
          };
          occs.push(row);
          const client = clients.find((c) => c.id === data.clientId)!;
          return include?.client ? { ...row, client } : row;
        },
        update: async ({
          where,
          data,
          include,
        }: {
          where: { id: string };
          data: Partial<{
            endDate: Date | null;
            notes: string | null;
            startDate: Date;
            client: { connect: { id: string } };
          }>;
          include?: { client: true };
        }) => {
          const idx = occs.findIndex((o) => o.id === where.id);
          const cur = occs[idx];
          let clientId = cur.clientId;
          if (data.client?.connect) clientId = data.client.connect.id;
          const next = {
            ...cur,
            clientId,
            endDate: data.endDate !== undefined ? data.endDate : cur.endDate,
            notes: data.notes !== undefined ? data.notes : cur.notes,
            startDate: data.startDate ?? cur.startDate,
          };
          occs[idx] = next;
          const client = clients.find((c) => c.id === next.clientId)!;
          return include?.client ? { ...next, client } : next;
        },
        findUnique: async ({
          where,
          include,
        }: {
          where: { id: string };
          include?: { client: true };
        }) => {
          const row = occs.find((o) => o.id === where.id);
          if (!row) return null;
          const client = clients.find((c) => c.id === row.clientId)!;
          return include?.client ? { ...row, client } : row;
        },
      },
    };

    const prisma = {
      ...db,
      $transaction: async (arg: ((tx: typeof db) => Promise<unknown>) | Promise<unknown>[]) => {
        if (typeof arg === 'function') return arg(db);
        return Promise.all(arg);
      },
      property: {
        ...db.property,
        // used by PropertiesService.create
      },
    };

    // Wire PropertiesService.create through full service using extended prisma
    const full = {
      $transaction: prisma.$transaction,
      property: {
        ...db.property,
        count: async () => props.length,
        findMany: async () => props,
      },
      client: db.client,
      maintenanceRequest: {
        ...db.maintenanceRequest,
        create: async () => {
          throw new Error('unused');
        },
        findUnique: async () => null,
        update: async () => {
          throw new Error('unused');
        },
      },
      occupancyRecord: db.occupancyRecord,
    };

    return {
      service: new PropertiesService(full as never),
      props,
      async seedProperty(status = 'Available') {
        const row: PropRow = {
          id: PROP_ID,
          name: 'Occ HQ',
          address: '1',
          type: 'Office',
          size: new Prisma.Decimal(10),
          status,
          statusBeforeMaintenance: null,
          archivedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        props.push(row);
        return row;
      },
    };
  }

  it('active occupancy sets property Occupied', async () => {
    const { service, seedProperty, props } = createOccService();
    await seedProperty('Available');
    const occ = await service.createOccupancy(PROP_ID, {
      clientId: CLIENT_ID,
      startDate: '2026-08-01',
      notes: 'Lease',
    });
    assert.equal(occ.property?.status, 'Occupied');
    assert.equal(props[0].status, 'Occupied');
    assert.equal(occ.clientName, 'Acme');
  });

  it('ending last occupancy restores Available', async () => {
    const { service, seedProperty } = createOccService();
    await seedProperty('Available');
    const occ = await service.createOccupancy(PROP_ID, {
      clientId: CLIENT_ID,
      startDate: '2026-08-01',
    });
    const ended = await service.updateOccupancy(occ.id, {
      endDate: '2026-08-10',
    });
    assert.equal(ended.property?.status, 'Available');
    assert.equal(ended.endDate, '2026-08-10');
  });

  it('rejects unknown client', async () => {
    const { service, seedProperty } = createOccService();
    await seedProperty();
    await assert.rejects(
      () =>
        service.createOccupancy(PROP_ID, {
          clientId: '99999999-9999-4999-8999-999999999999',
          startDate: '2026-08-01',
        }),
      (err: unknown) => errorPayload(err).code === 'CLIENT_NOT_FOUND',
    );
  });
});
