import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UnauthorizedException } from '@nestjs/common';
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

  return {
    service: new AuthService(
      prisma as never,
      jwtService as unknown as JwtService,
      auditService as never,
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
