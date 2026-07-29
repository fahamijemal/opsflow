import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException, HttpException } from '@nestjs/common';
import { UsersService } from './users.service';
import { AuthService } from '../foundation/auth/auth.service';

const ACTOR = '22222222-2222-4222-8222-222222222222';

function errorPayload(err: unknown): { code?: string; message?: string } {
  assert.ok(err instanceof HttpException);
  const body = err.getResponse() as { error?: { code?: string; message?: string } };
  return body.error ?? {};
}

function createService() {
  const users: Array<{
    id: string;
    email: string;
    displayName: string;
    phone: string | null;
    department: string | null;
    role: string | null;
    status: string;
    isPlatformAdmin: boolean;
    passwordHash: string;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const prisma = {
    user: {
      count: async () => users.length,
      findMany: async ({
        skip,
        take,
      }: {
        skip: number;
        take: number;
      }) => users.slice(skip, skip + take),
      findUnique: async ({
        where,
      }: {
        where: { id: string };
      }) => users.find((u) => u.id === where.id) ?? null,
      create: async ({ data }: { data: (typeof users)[number] }) => {
        const row = {
          ...data,
          id: data.id ?? `user-${users.length + 1}`,
          status: data.status ?? 'active',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        users.push(row);
        return row;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<(typeof users)[number]>;
      }) => {
        const row = users.find((u) => u.id === where.id);
        if (!row) throw new Error('missing');
        Object.assign(row, data, { updatedAt: new Date() });
        return row;
      },
    },
  };

  const authService = {
    toAuthUserDto: (user: (typeof users)[number]) => ({
      id: user.id,
      email: user.email,
      name: user.displayName,
      displayName: user.displayName,
      phone: user.phone,
      department: user.department,
      roleCode: user.role,
      status: user.status,
      permissions: [],
      isPlatformAdmin: user.isPlatformAdmin,
    }),
  } as unknown as AuthService;

  const auditService = { record: async () => undefined };

  const service = new UsersService(
    prisma as never,
    authService,
    auditService as never,
  );
  return { service, users };
}

describe('UsersService', () => {
  it('creates a user without a role as unassigned', async () => {
    const { service, users } = createService();
    const created = await service.create(ACTOR, {
      email: 'new@dev.local',
      password: 'password1',
      displayName: 'New User',
    });
    assert.equal(created.roleCode, null);
    assert.equal(users[0]?.role, null);
    assert.equal(users[0]?.isPlatformAdmin, false);
  });

  it('assigns admin/manager/staff via updateRole', async () => {
    const { service, users } = createService();
    const created = await service.create(ACTOR, {
      email: 'staff@dev.local',
      password: 'password1',
      name: 'Staff User',
    });
    const updated = await service.updateRole(ACTOR,
      created.id,
      'staff',
    );
    assert.equal(updated.roleCode, 'staff');
    assert.equal(users[0]?.role, 'staff');
  });

  it('rejects an invalid roleCode on create', async () => {
    const { service } = createService();
    await assert.rejects(
      () =>
        service.create(ACTOR, {
          email: 'bad@dev.local',
          password: 'password1',
          displayName: 'Bad',
          roleCode: 'tenant_admin' as never,
        }),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
  });

  it('does not accept roleCode on profile update', async () => {
    const { service } = createService();
    const created = await service.create(ACTOR, {
      email: 'edit@dev.local',
      password: 'password1',
      displayName: 'Edit Me',
      roleCode: 'staff',
    });
    const updated = await service.update(ACTOR, created.id, {
      displayName: 'Edited',
    });
    assert.equal(updated.displayName, 'Edited');
    assert.equal(updated.roleCode, 'staff');
    await assert.rejects(
      () =>
        service.update(ACTOR, created.id, {
          displayName: '',
        }),
      (err: unknown) => err instanceof BadRequestException,
    );
  });

  it('updates status for another user but rejects self-deactivate', async () => {
    const { service, users } = createService();
    const created = await service.create(ACTOR, {
      email: 'toggle@dev.local',
      password: 'password1',
      displayName: 'Toggle Me',
      roleCode: 'staff',
    });
    assert.equal(created.status, 'active');
    const inactive = await service.updateStatus(ACTOR, created.id, 'inactive');
    assert.equal(inactive.status, 'inactive');
    assert.equal(users[0]?.status, 'inactive');
    await assert.rejects(
      () => service.updateStatus(ACTOR, ACTOR, 'inactive'),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
  });

  it('lets a user update their own contact fields via updateMe', async () => {
    const { service } = createService();
    const created = await service.create(ACTOR, {
      email: 'me@dev.local',
      password: 'password1',
      displayName: 'Me',
      roleCode: 'staff',
    });
    const updated = await service.updateMe(created.id, {
      displayName: 'Me Updated',
      phone: '555',
      department: 'Ops',
    });
    assert.equal(updated.displayName, 'Me Updated');
    assert.equal(updated.phone, '555');
    assert.equal(updated.department, 'Ops');
    assert.equal(updated.roleCode, 'staff');
    await assert.rejects(
      () => service.updateMe(created.id, {}),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
  });
});
