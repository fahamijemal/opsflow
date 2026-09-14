import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ClientsService } from './clients.service';

const CLIENT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CLIENT_ID_2 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab';
const USER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const LOG_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const LOG_ID_2 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccd';
const PROPERTY_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const OCC_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const OCC_ID_2 = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeef';
const MANAGER_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const BAD_MANAGER_ID = 'ffffffff-ffff-4fff-8fff-fffffffffffe';

function errorPayload(err: unknown): { code?: string; message?: string } {
  assert.ok(err instanceof HttpException);
  const body = err.getResponse() as {
    error?: { code?: string; message?: string };
  };
  return body.error ?? {};
}

type ClientRow = {
  id: string;
  name: string;
  type: string;
  email: string;
  phone: string | null;
  status: string;
  address: string | null;
  city: string | null;
  country: string | null;
  companyName: string | null;
  jobTitle: string | null;
  notes: string | null;
  website: string | null;
  assignedManagerUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type LogRow = {
  id: string;
  clientId: string;
  type: string;
  notes: string;
  createdBy: string;
  createdAt: Date;
};

type OccRow = {
  id: string;
  propertyId: string;
  clientId: string;
  startDate: Date;
  endDate: Date | null;
  notes: string | null;
  createdAt: Date;
  property: {
    id: string;
    name: string;
    address: string;
    status: string;
  };
};

type Where = {
  OR?: Array<
    | { name: { contains: string; mode: 'insensitive' } }
    | { email: { contains: string; mode: 'insensitive' } }
  >;
  status?: string;
};

function matches(row: ClientRow, where: Where): boolean {
  if (where.status && row.status !== where.status) return false;
  if (!where.OR) return true;
  return where.OR.some((clause) => {
    if ('name' in clause) {
      return row.name
        .toLowerCase()
        .includes(clause.name.contains.toLowerCase());
    }
    return row.email
      .toLowerCase()
      .includes(clause.email.contains.toLowerCase());
  });
}

function createService() {
  const rows: ClientRow[] = [];
  const logs: LogRow[] = [];
  const occupancy: OccRow[] = [];
  let clientSeq = 0;
  let logSeq = 0;
  const author = {
    id: USER_ID,
    displayName: 'Dev Admin',
  };

  const prisma = {
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
    user: {
      findUnique: async ({
        where,
      }: {
        where: { id: string };
        select?: { id: true };
      }) => {
        if (where.id === MANAGER_ID || where.id === USER_ID) {
          return { id: where.id };
        }
        return null;
      },
    },
    client: {
      count: async ({ where }: { where: Where }) =>
        rows.filter((r) => matches(r, where)).length,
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
        let list = rows.filter((r) => matches(r, where));
        const [[field, dir]] = Object.entries(orderBy);
        list = [...list].sort((a, b) => {
          const av = a[field as keyof ClientRow];
          const bv = b[field as keyof ClientRow];
          let cmp = 0;
          if (av instanceof Date && bv instanceof Date) {
            cmp = av.getTime() - bv.getTime();
          } else {
            cmp = String(av).localeCompare(String(bv));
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
          contactLogs?: {
            orderBy: { createdAt: 'desc' };
            include: { author: true };
          };
          occupancyRecords?: {
            orderBy: { startDate: 'desc' };
            include: { property: true };
          };
        };
      }) => {
        const row = rows.find((r) => r.id === where.id);
        if (!row) return null;
        const result: ClientRow & {
          contactLogs?: Array<LogRow & { author: typeof author }>;
          occupancyRecords?: OccRow[];
        } = { ...row };
        if (include?.contactLogs) {
          result.contactLogs = logs
            .filter((l) => l.clientId === row.id)
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .map((l) => ({ ...l, author }));
        }
        if (include?.occupancyRecords) {
          result.occupancyRecords = occupancy
            .filter((o) => o.clientId === row.id)
            .sort((a, b) => b.startDate.getTime() - a.startDate.getTime());
        }
        return result;
      },
      create: async ({
        data,
      }: {
        data: {
          name: string;
          type: string;
          email: string;
          phone: string | null;
          status: string;
          address?: string | null;
          city?: string | null;
          country?: string | null;
          companyName?: string | null;
          jobTitle?: string | null;
          notes?: string | null;
          website?: string | null;
          assignedManagerUserId?: string | null;
        };
      }) => {
        if (rows.some((r) => r.email === data.email)) {
          throw new Prisma.PrismaClientKnownRequestError('unique', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        clientSeq += 1;
        const now = new Date(`2026-08-0${Math.min(clientSeq, 9)}T12:00:00.000Z`);
        const row: ClientRow = {
          id: clientSeq === 1 ? CLIENT_ID : CLIENT_ID_2,
          name: data.name,
          type: data.type,
          email: data.email,
          phone: data.phone,
          status: data.status,
          address: data.address ?? null,
          city: data.city ?? null,
          country: data.country ?? null,
          companyName: data.companyName ?? null,
          jobTitle: data.jobTitle ?? null,
          notes: data.notes ?? null,
          website: data.website ?? null,
          assignedManagerUserId: data.assignedManagerUserId ?? null,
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
        data: Record<string, unknown>;
      }) => {
        const row = rows.find((r) => r.id === where.id);
        if (!row) throw new Error('missing');
        const next = { ...data };
        if (
          next.assignedManager &&
          typeof next.assignedManager === 'object' &&
          next.assignedManager !== null
        ) {
          const rel = next.assignedManager as {
            connect?: { id: string };
            disconnect?: boolean;
          };
          if (rel.disconnect) {
            row.assignedManagerUserId = null;
          } else if (rel.connect?.id) {
            row.assignedManagerUserId = rel.connect.id;
          }
          delete next.assignedManager;
        }
        Object.assign(row, next, { updatedAt: new Date() });
        return row;
      },
    },
    contactLog: {
      create: async ({
        data,
        include,
      }: {
        data: {
          clientId: string;
          type: string;
          notes: string;
          createdBy: string;
        };
        include?: { author: true };
      }) => {
        logSeq += 1;
        const row: LogRow = {
          id: logSeq === 1 ? LOG_ID : LOG_ID_2,
          clientId: data.clientId,
          type: data.type,
          notes: data.notes,
          createdBy: data.createdBy,
          createdAt: new Date(`2026-08-1${logSeq}T12:00:00.000Z`),
        };
        logs.push(row);
        if (include?.author) {
          return { ...row, author };
        }
        return row;
      },
    },
  };

  return {
    service: new ClientsService(prisma as never),
    occupancy,
    seedOccupancy(input: {
      clientId: string;
      startDate: string;
      endDate?: string | null;
      propertyName?: string;
    }) {
      const id = occupancy.length === 0 ? OCC_ID : OCC_ID_2;
      occupancy.push({
        id,
        propertyId: PROPERTY_ID,
        clientId: input.clientId,
        startDate: new Date(`${input.startDate}T00:00:00.000Z`),
        endDate: input.endDate
          ? new Date(`${input.endDate}T00:00:00.000Z`)
          : null,
        notes: null,
        createdAt: new Date('2026-08-01T12:00:00.000Z'),
        property: {
          id: PROPERTY_ID,
          name: input.propertyName ?? 'HQ Tower',
          address: '1 Main St',
          status: 'Occupied',
        },
      });
    },
  };
}

describe('ClientsService', () => {
  it('creates with default Lead and lists it', async () => {
    const { service } = createService();
    const created = await service.create({
      name: 'Acme',
      type: 'organization',
      email: 'Ops@Acme.Example',
    });
    assert.equal(created.status, 'Lead');
    assert.equal(created.email, 'ops@acme.example');
    assert.equal((await service.list(1, 20)).meta.total, 1);
  });

  it('searches by name or email with q', async () => {
    const { service } = createService();
    await service.create({
      name: 'North Wind',
      type: 'individual',
      email: 'north@example.com',
    });
    await service.create({
      name: 'South Co',
      type: 'organization',
      email: 'hello@south.example',
    });
    assert.equal((await service.list(1, 20, { q: 'wind' })).data[0]?.name, 'North Wind');
    assert.equal(
      (await service.list(1, 20, { q: 'south.example' })).data[0]?.name,
      'South Co',
    );
  });

  it('filters by status and sorts by name', async () => {
    const { service } = createService();
    await service.create({
      name: 'Beta',
      type: 'individual',
      email: 'b@x.com',
      status: 'Lead',
    });
    await service.create({
      name: 'Alpha',
      type: 'organization',
      email: 'a@x.com',
      status: 'Active',
    });
    assert.equal((await service.list(1, 20, { status: 'Active' })).meta.total, 1);
    const sorted = await service.list(1, 20, { sort: 'name', order: 'asc' });
    assert.deepEqual(
      sorted.data.map((c) => c.name),
      ['Alpha', 'Beta'],
    );
    await assert.rejects(
      () => service.list(1, 20, { sort: 'color' }),
      (err: unknown) => errorPayload(err).code === 'VALIDATION_ERROR',
    );
  });

  it('patches status and rejects invalid type', async () => {
    const { service } = createService();
    const created = await service.create({
      name: 'Acme',
      type: 'organization',
      email: 'a@b.co',
    });
    assert.equal(
      (await service.update(created.id, { status: 'Active' })).status,
      'Active',
    );
    await assert.rejects(
      () => service.create({ name: 'X', type: 'corp', email: 'x@y.z' }),
      (err: unknown) => {
        assert.ok(err instanceof BadRequestException);
        return errorPayload(err).code === 'VALIDATION_ERROR';
      },
    );
  });

  it('rejects duplicate email with EMAIL_TAKEN', async () => {
    const { service } = createService();
    await service.create({
      name: 'One',
      type: 'individual',
      email: 'dup@example.com',
    });
    await assert.rejects(
      () =>
        service.create({
          name: 'Two',
          type: 'individual',
          email: 'DUP@example.com',
        }),
      (err: unknown) => {
        assert.ok(err instanceof ConflictException);
        return errorPayload(err).code === 'EMAIL_TAKEN';
      },
    );
  });

  it('getById throws CLIENT_NOT_FOUND', async () => {
    const { service } = createService();
    await assert.rejects(
      () => service.getById(CLIENT_ID),
      (err: unknown) => {
        assert.ok(err instanceof NotFoundException);
        return errorPayload(err).code === 'CLIENT_NOT_FOUND';
      },
    );
  });

  it('adds contact logs newest-first with author name', async () => {
    const { service } = createService();
    const client = await service.create({
      name: 'Acme',
      type: 'organization',
      email: 'a@b.co',
    });
    const first = await service.addContactLog(client.id, USER_ID, {
      type: 'call',
      notes: 'First call',
    });
    assert.equal(first.createdByName, 'Dev Admin');
    await service.addContactLog(client.id, USER_ID, {
      type: 'email',
      notes: 'Second email',
    });
    const got = await service.getById(client.id);
    assert.equal(got.contactLogs?.length, 2);
    assert.equal(got.contactLogs?.[0]?.notes, 'Second email');
    assert.equal(got.contactLogs?.[1]?.notes, 'First call');
  });

  it('rejects invalid contact log type', async () => {
    const { service } = createService();
    const client = await service.create({
      name: 'Acme',
      type: 'organization',
      email: 'a@b.co',
    });
    await assert.rejects(
      () =>
        service.addContactLog(client.id, USER_ID, {
          type: 'fax',
          notes: 'Nope',
        }),
      (err: unknown) => errorPayload(err).code === 'VALIDATION_ERROR',
    );
  });

  it('creates/updates profile fields including assigned manager', async () => {
    const { service } = createService();
    const created = await service.create({
      name: 'Acme',
      type: 'organization',
      email: 'a@b.co',
      address: '12 Bole Rd',
      city: 'Addis Ababa',
      country: 'ET',
      companyName: 'Acme PLC',
      jobTitle: 'CTO',
      website: 'https://acme.example',
      notes: 'VIP',
      assignedManagerUserId: MANAGER_ID,
    });
    assert.equal(created.address, '12 Bole Rd');
    assert.equal(created.companyName, 'Acme PLC');
    assert.equal(created.assignedManagerUserId, MANAGER_ID);
    assert.equal(created.notes, 'VIP');

    const updated = await service.update(created.id, {
      city: 'Adama',
      assignedManagerUserId: null,
    });
    assert.equal(updated.city, 'Adama');
    assert.equal(updated.assignedManagerUserId, null);
  });

  it('rejects invalid assignedManagerUserId with VALIDATION_ERROR', async () => {
    const { service } = createService();
    await assert.rejects(
      () =>
        service.create({
          name: 'Acme',
          type: 'organization',
          email: 'a@b.co',
          assignedManagerUserId: BAD_MANAGER_ID,
        }),
      (err: unknown) => {
        assert.ok(err instanceof BadRequestException);
        return errorPayload(err).code === 'VALIDATION_ERROR';
      },
    );
  });

  it('self-update allows contact fields and rejects manager / omits notes', async () => {
    const { service } = createService();
    const created = await service.create({
      name: 'Acme',
      type: 'organization',
      email: 'a@b.co',
      notes: 'staff only',
      assignedManagerUserId: MANAGER_ID,
    });

    const self = await service.update(
      created.id,
      {
        phone: '+251911',
        companyName: 'Acme Self',
        jobTitle: 'Owner',
        address: 'New addr',
        city: 'AA',
        country: 'ET',
        website: 'https://self.example',
      },
      { selfUpdate: true },
    );
    assert.equal(self.phone, '+251911');
    assert.equal(self.companyName, 'Acme Self');
    assert.equal(self.assignedManagerUserId, MANAGER_ID);
    assert.equal(self.notes, undefined);

    await assert.rejects(
      () =>
        service.update(
          created.id,
          { assignedManagerUserId: USER_ID },
          { selfUpdate: true },
        ),
      (err: unknown) => errorPayload(err).code === 'VALIDATION_ERROR',
    );

    const staffRead = await service.getById(created.id);
    assert.equal(staffRead.notes, 'staff only');
    const selfRead = await service.getById(created.id, { omitNotes: true });
    assert.equal(selfRead.notes, undefined);
  });

  it('getById embeds occupancy with property fields newest start first', async () => {
    const ctx = createService();
    const client = await ctx.service.create({
      name: 'Acme',
      type: 'organization',
      email: 'a@b.co',
    });
    ctx.seedOccupancy({
      clientId: client.id,
      startDate: '2026-01-01',
      endDate: '2026-03-01',
      propertyName: 'Old Building',
    });
    ctx.seedOccupancy({
      clientId: client.id,
      startDate: '2026-06-01',
      endDate: null,
      propertyName: 'HQ Tower',
    });
    // Second seed reuses PROPERTY_ID; override name on second row
    ctx.occupancy[1]!.property.name = 'HQ Tower';
    ctx.occupancy[0]!.property = {
      id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2',
      name: 'Old Building',
      address: '2 Side St',
      status: 'Available',
    };
    ctx.occupancy[0]!.propertyId = ctx.occupancy[0]!.property.id;

    const got = await ctx.service.getById(client.id);
    assert.equal(got.occupancyRecords?.length, 2);
    assert.equal(got.occupancyRecords?.[0]?.propertyName, 'HQ Tower');
    assert.equal(got.occupancyRecords?.[0]?.startDate, '2026-06-01');
    assert.equal(got.occupancyRecords?.[0]?.endDate, null);
    assert.equal(got.occupancyRecords?.[1]?.propertyName, 'Old Building');
    assert.equal(got.occupancyRecords?.[1]?.endDate, '2026-03-01');
  });
});
