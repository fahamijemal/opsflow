import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';

const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PASSWORD = 'password1';

function errorPayload(err: unknown): { code?: string } {
  assert.ok(err instanceof UnauthorizedException);
  const body = err.getResponse() as {
    error?: { code?: string };
  };
  return body.error ?? {};
}

async function createService(opts?: {
  status?: string;
  skipUser?: boolean;
}) {
  const passwordHash = await argon2.hash(PASSWORD);
  const users = opts?.skipUser
    ? []
    : [
        {
          id: USER_ID,
          email: 'admin@dev.local',
          passwordHash,
          displayName: 'Admin',
          phone: null,
          department: null,
          isPlatformAdmin: true,
          role: 'admin',
          status: opts?.status ?? 'active',
          clientId: null,
        },
      ];

  const activities: Array<{
    userId: string;
    success: boolean;
    ipAddress: string | null;
  }> = [];

  const prisma = {
    user: {
      findUnique: async ({ where }: { where: { email?: string; id?: string } }) => {
        if (where.email) {
          return users.find((u) => u.email === where.email) ?? null;
        }
        return users.find((u) => u.id === where.id) ?? null;
      },
    },
    loginActivity: {
      create: async ({
        data,
      }: {
        data: { userId: string; success: boolean; ipAddress: string | null };
      }) => {
        activities.push(data);
        return {
          id: 'act-1',
          ...data,
          createdAt: new Date('2026-08-14T12:00:00.000Z'),
        };
      },
    },
  };

  const jwtService = {
    signAsync: async () => 'token',
  };

  const auditService = { record: async () => undefined };
  const mailService = {
    sendPasswordResetEmail: async () => false,
  };

  return {
    service: new AuthService(
      prisma as never,
      jwtService as unknown as JwtService,
      auditService as never,
      mailService as never,
    ),
    activities,
  };
}

describe('AuthService login activity', () => {
  it('records a successful login', async () => {
    const { service, activities } = await createService();
    const result = await service.login(
      'admin@dev.local',
      PASSWORD,
      '203.0.113.10',
    );
    assert.equal(result.accessToken, 'token');
    assert.equal(activities.length, 1);
    assert.equal(activities[0]?.success, true);
    assert.equal(activities[0]?.userId, USER_ID);
    assert.equal(activities[0]?.ipAddress, '203.0.113.10');
  });

  it('records a failed login for a known email', async () => {
    const { service, activities } = await createService();
    await assert.rejects(
      () => service.login('admin@dev.local', 'wrong-password', '198.51.100.7'),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'INVALID_CREDENTIALS');
        return true;
      },
    );
    assert.equal(activities.length, 1);
    assert.equal(activities[0]?.success, false);
    assert.equal(activities[0]?.ipAddress, '198.51.100.7');
  });

  it('records a failed login for an inactive user', async () => {
    const { service, activities } = await createService({ status: 'inactive' });
    await assert.rejects(
      () => service.login('admin@dev.local', PASSWORD, '192.0.2.1'),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'USER_INACTIVE');
        return true;
      },
    );
    assert.equal(activities.length, 1);
    assert.equal(activities[0]?.success, false);
  });

  it('rejects login for an invited user with USER_INACTIVE', async () => {
    const { service, activities } = await createService({ status: 'invited' });
    await assert.rejects(
      () => service.login('admin@dev.local', PASSWORD, '192.0.2.2'),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'USER_INACTIVE');
        return true;
      },
    );
    assert.equal(activities.length, 1);
    assert.equal(activities[0]?.success, false);
  });

  it('does not record an attempt for an unknown email', async () => {
    const { service, activities } = await createService({ skipUser: true });
    await assert.rejects(
      () => service.login('missing@dev.local', PASSWORD, '192.0.2.9'),
      (err: unknown) => {
        assert.equal(errorPayload(err).code, 'INVALID_CREDENTIALS');
        return true;
      },
    );
    assert.equal(activities.length, 0);
  });
});

describe('AuthService activate', () => {
  it('previews and activates a valid invite, then rejects reuse', async () => {
    const { createHash } = await import('node:crypto');
    const rawToken = 'test-invite-token-value';
    const tokenLookup = createHash('sha256').update(rawToken).digest('hex');
    const tokenHash = await argon2.hash(rawToken, { type: argon2.argon2id });
    const user = {
      id: USER_ID,
      email: 'invitee@dev.local',
      passwordHash: await argon2.hash('unusable'),
      displayName: 'Invitee',
      phone: null,
      department: null,
      isPlatformAdmin: false,
      role: 'staff',
      clientId: null,
      status: 'invited',
    };
    const invite = {
      id: 'invite-1',
      userId: USER_ID,
      tokenLookup,
      tokenHash,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null as Date | null,
      user,
    };

    const prisma = {
      userInvite: {
        findUnique: async ({ where }: { where: { tokenLookup: string } }) =>
          where.tokenLookup === invite.tokenLookup ? { ...invite, user } : null,
        update: async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { usedAt: Date };
        }) => {
          if (where.id === invite.id) invite.usedAt = data.usedAt;
          return invite;
        },
      },
      user: {
        update: async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { passwordHash: string; status: string };
        }) => {
          if (where.id === user.id) {
            Object.assign(user, data);
          }
          return user;
        },
        findUnique: async () => user,
      },
      $transaction: async (fn: (tx: typeof prisma) => Promise<unknown>) =>
        fn(prisma),
      loginActivity: { create: async () => undefined },
    };

    const jwtService = { signAsync: async () => 'activated-token' };
    const auditService = { record: async () => undefined };
    const mailService = { sendPasswordResetEmail: async () => false };
    const service = new AuthService(
      prisma as never,
      jwtService as unknown as JwtService,
      auditService as never,
      mailService as never,
    );

    const preview = await service.previewActivate(rawToken);
    assert.equal(preview.email, 'invitee@dev.local');
    assert.equal(preview.roleCode, 'staff');

    const activated = await service.activate(rawToken, 'password1');
    assert.equal(activated.accessToken, 'activated-token');
    assert.equal(activated.user.status, 'active');
    assert.ok(invite.usedAt);

    await assert.rejects(
      () => service.activate(rawToken, 'password1'),
      (err: unknown) => {
        assert.ok(err instanceof BadRequestException);
        const body = err.getResponse() as { error?: { code?: string } };
        assert.equal(body.error?.code, 'INVITE_INVALID');
        return true;
      },
    );
  });
});

describe('AuthService password reset', () => {
  it('returns generic success for unknown email', async () => {
    const { service } = await createService({ skipUser: true });
    const result = await service.requestPasswordReset('nobody@dev.local');
    assert.deepEqual(result, { ok: true, emailSent: false });
  });

  it('skips token for inactive users', async () => {
    const { service } = await createService({ status: 'inactive' });
    const result = await service.requestPasswordReset('admin@dev.local');
    assert.deepEqual(result, { ok: true, emailSent: false });
  });

  it('creates reset URL when SMTP is off and completes reset once', async () => {
    const { createHash } = await import('node:crypto');
    const passwordHash = await argon2.hash(PASSWORD);
    const user = {
      id: USER_ID,
      email: 'admin@dev.local',
      passwordHash,
      displayName: 'Admin',
      phone: null,
      department: null,
      isPlatformAdmin: true,
      role: 'admin',
      clientId: null,
      status: 'active',
    };

    const resets: Array<{
      id: string;
      userId: string;
      tokenLookup: string;
      tokenHash: string;
      expiresAt: Date;
      usedAt: Date | null;
    }> = [];

    let mailed = false;
    const prisma = {
      user: {
        findUnique: async ({
          where,
        }: {
          where: { email?: string; id?: string };
        }) => {
          if (where.email) {
            return where.email === user.email ? user : null;
          }
          return where.id === user.id ? user : null;
        },
        update: async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { passwordHash: string };
        }) => {
          if (where.id === user.id) Object.assign(user, data);
          return user;
        },
      },
      passwordReset: {
        deleteMany: async ({
          where,
        }: {
          where?: {
            userId?: string;
            usedAt?: null;
            id?: { not: string };
          };
        } = {}) => {
          const before = resets.length;
          for (let i = resets.length - 1; i >= 0; i--) {
            const row = resets[i]!;
            if (where.userId && row.userId !== where.userId) continue;
            if (where.usedAt === null && row.usedAt !== null) continue;
            if (where.id?.not && row.id === where.id.not) continue;
            resets.splice(i, 1);
          }
          return { count: before - resets.length };
        },
        create: async ({
          data,
        }: {
          data: {
            userId: string;
            tokenLookup: string;
            tokenHash: string;
            expiresAt: Date;
          };
        }) => {
          const row = {
            id: 'reset-1',
            ...data,
            usedAt: null as Date | null,
          };
          resets.push(row);
          return row;
        },
        findUnique: async ({
          where,
        }: {
          where: { tokenLookup: string };
        }) => {
          const row = resets.find((r) => r.tokenLookup === where.tokenLookup);
          return row ? { ...row, user } : null;
        },
        update: async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { usedAt: Date };
        }) => {
          const row = resets.find((r) => r.id === where.id);
          if (row) row.usedAt = data.usedAt;
          return row;
        },
      },
      $transaction: async (fn: (tx: typeof prisma) => Promise<unknown>) =>
        fn(prisma),
      loginActivity: { create: async () => undefined },
    };

    const jwtService = { signAsync: async () => 'reset-token' };
    const auditService = { record: async () => undefined };
    const mailService = {
      sendPasswordResetEmail: async () => {
        mailed = true;
        return false;
      },
    };
    const service = new AuthService(
      prisma as never,
      jwtService as unknown as JwtService,
      auditService as never,
      mailService as never,
    );

    const requested = await service.requestPasswordReset('admin@dev.local');
    assert.equal(requested.ok, true);
    assert.equal(requested.emailSent, false);
    assert.ok(requested.resetUrl);
    assert.equal(mailed, true);
    assert.equal(resets.length, 1);

    const rawToken = new URL(
      requested.resetUrl!.startsWith('http')
        ? requested.resetUrl!
        : `http://localhost${requested.resetUrl}`,
    ).searchParams.get('token');
    assert.ok(rawToken);

    const lookup = createHash('sha256').update(rawToken).digest('hex');
    assert.equal(resets[0]!.tokenLookup, lookup);

    const preview = await service.previewPasswordReset(rawToken);
    assert.equal(preview.email, 'admin@dev.local');

    const session = await service.resetPassword(rawToken, 'password2');
    assert.equal(session.accessToken, 'reset-token');
    assert.ok(resets[0]!.usedAt);
    assert.ok(await argon2.verify(user.passwordHash, 'password2'));

    await assert.rejects(
      () => service.resetPassword(rawToken, 'password3'),
      (err: unknown) => {
        assert.ok(err instanceof BadRequestException);
        const body = err.getResponse() as { error?: { code?: string } };
        assert.equal(body.error?.code, 'RESET_INVALID');
        return true;
      },
    );
  });
});
