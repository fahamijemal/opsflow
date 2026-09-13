import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException, HttpException, NotFoundException } from '@nestjs/common';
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
    clientId: string | null;
    passwordHash: string;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const activities: Array<{
    id: string;
    userId: string;
    success: boolean;
    ipAddress: string | null;
    createdAt: Date;
  }> = [];

  const invites: Array<{
    id: string;
    userId: string;
    createdByUserId: string;
    tokenLookup: string;
    tokenHash: string;
    expiresAt: Date;
    usedAt: Date | null;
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
    userInvite: {
      create: async ({
        data,
      }: {
        data: {
          userId: string;
          createdByUserId: string;
          tokenLookup: string;
          tokenHash: string;
          expiresAt: Date;
        };
      }) => {
        invites.push({
          id: `invite-${invites.length + 1}`,
          ...data,
          usedAt: null,
        });
        return invites[invites.length - 1];
      },
      deleteMany: async ({
        where,
      }: {
        where: { userId: string; usedAt: null };
      }) => {
        const before = invites.length;
        for (let i = invites.length - 1; i >= 0; i -= 1) {
          const row = invites[i]!;
          if (row.userId === where.userId && row.usedAt === null) {
            invites.splice(i, 1);
          }
        }
        return { count: before - invites.length };
      },
    },
    loginActivity: {
      count: async ({ where }: { where: { userId: string } }) =>
        activities.filter((a) => a.userId === where.userId).length,
      findMany: async ({
        where,
        skip,
        take,
      }: {
        where: { userId: string };
        skip: number;
        take: number;
      }) =>
        activities
          .filter((a) => a.userId === where.userId)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(skip, skip + take),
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
      clientId: (user as { clientId?: string | null }).clientId ?? null,
      status: user.status,
      permissions: [],
      isPlatformAdmin: user.isPlatformAdmin,
    }),
    toLoginActivityDto: (row: (typeof activities)[number]) => ({
      id: row.id,
      userId: row.userId,
      success: row.success,
      ipAddress: row.ipAddress,
      createdAt: row.createdAt.toISOString(),
    }),
  } as unknown as AuthService;

  const auditService = { record: async () => undefined };
  const mailService = {
    sendInviteEmail: async () => false,
  };

  const service = new UsersService(
    prisma as never,
    authService,
    auditService as never,
    mailService as never,
  );
  return { service, users, activities, invites };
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

  it('changes a password only with the current password', async () => {
    const { service } = createService();
    const created = await service.create(ACTOR, { email: 'password@dev.local', password: 'password1', displayName: 'Password User' });
    await assert.rejects(
      () => service.changePassword(created.id, { currentPassword: 'incorrect', newPassword: 'password2' }),
      (err: unknown) => { assert.equal(errorPayload(err).code, 'INVALID_CURRENT_PASSWORD'); return true; },
    );
    await service.changePassword(created.id, { currentPassword: 'password1', newPassword: 'password2' });
    await service.changePassword(created.id, { currentPassword: 'password2', newPassword: 'password3' });
  });

  it('lists login activity newest-first and 404s unknown users', async () => {
    const { service, activities } = createService();
    const created = await service.create(ACTOR, {
      email: 'login@dev.local',
      password: 'password1',
      displayName: 'Login User',
    });
    activities.push(
      {
        id: 'a1',
        userId: created.id,
        success: true,
        ipAddress: '203.0.113.10',
        createdAt: new Date('2026-08-14T10:00:00.000Z'),
      },
      {
        id: 'a2',
        userId: created.id,
        success: false,
        ipAddress: '198.51.100.7',
        createdAt: new Date('2026-08-14T11:00:00.000Z'),
      },
    );
    const listed = await service.listLoginActivity(created.id, 1, 20);
    assert.equal(listed.meta.total, 2);
    assert.equal(listed.data[0]?.id, 'a2');
    assert.equal(listed.data[0]?.success, false);
    assert.equal(listed.data[1]?.success, true);

    await assert.rejects(
      () =>
        service.listLoginActivity(
          '99999999-9999-4999-8999-999999999999',
          1,
          20,
        ),
      (err: unknown) => err instanceof NotFoundException,
    );
  });

  it('invites a user with invited status and activation URL', async () => {
    const { service, users, invites } = createService();
    const invited = await service.invite(ACTOR, {
      email: 'invitee@dev.local',
      displayName: 'Invitee',
      roleCode: 'staff',
    });
    assert.equal(invited.user.status, 'invited');
    assert.equal(users[0]?.status, 'invited');
    assert.ok(invited.activationUrl.includes('/activate?token='));
    assert.equal(invited.emailSent, false);
    assert.equal(invites.length, 1);
  });

  it('resends invite only for invited users and replaces prior token', async () => {
    const { service, invites } = createService();
    const invited = await service.invite(ACTOR, {
      email: 'resend@dev.local',
      name: 'Resend Me',
      roleCode: 'manager',
    });
    const firstUrl = invited.activationUrl;
    assert.equal(invites.length, 1);
    const resent = await service.resendInvite(ACTOR, invited.user.id);
    assert.notEqual(resent.activationUrl, firstUrl);
    assert.equal(invites.length, 1);

    const active = await service.create(ACTOR, {
      email: 'active@dev.local',
      password: 'password1',
      displayName: 'Active',
    });
    await assert.rejects(
      () => service.resendInvite(ACTOR, active.id),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
  });

  it('rejects invited → active via status patch', async () => {
    const { service } = createService();
    const invited = await service.invite(ACTOR, {
      email: 'patch@dev.local',
      displayName: 'Patch Me',
      roleCode: 'staff',
    });
    await assert.rejects(
      () => service.updateStatus(ACTOR, invited.user.id, 'active'),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'VALIDATION_ERROR');
        return true;
      },
    );
  });
});
