import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';
import { PermissionsService } from './permissions.service';
import { REQUIRE_ANY_PERMISSIONS_KEY, REQUIRE_PERMISSIONS_KEY } from './require-permissions.decorator';
import type { RequestUser } from './current-user.decorator';

function httpContext(user?: RequestUser) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  };
}

describe('PermissionsGuard', () => {
  it('returns FORBIDDEN_ROLE with requiredRole when staff lacks documents:write', () => {
    const reflector = {
      getAllAndOverride: (key: string) => {
        if (key === REQUIRE_PERMISSIONS_KEY) return ['documents:write'];
        return undefined;
      },
    } as unknown as Reflector;
    const permissionsService = new PermissionsService();

    const guard = new PermissionsGuard(reflector, permissionsService);
    const user: RequestUser = {
      userId: 'u1',
      email: 'staff@dev.local',
      roleCode: 'staff',
      clientId: null,
      isPlatformAdmin: false,
    };

    assert.throws(
      () => guard.canActivate(httpContext(user) as never),
      (err: unknown) => {
        assert.ok(err instanceof ForbiddenException);
        const body = err.getResponse() as {
          error?: {
            code?: string;
            details?: { required?: string[]; requiredRole?: string };
          };
        };
        assert.equal(body.error?.code, 'FORBIDDEN_ROLE');
        assert.deepEqual(body.error?.details?.required, ['documents:write']);
        assert.equal(body.error?.details?.requiredRole, 'manager');
        return true;
      },
    );
  });

  it('denies an unassigned role on a protected route', () => {
    const reflector = {
      getAllAndOverride: (key: string) => {
        if (key === REQUIRE_PERMISSIONS_KEY) return ['users:read'];
        return undefined;
      },
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector, new PermissionsService());
    const user: RequestUser = {
      userId: 'u2',
      email: 'new@dev.local',
      roleCode: null,
      clientId: null,
      isPlatformAdmin: false,
    };

    assert.throws(
      () => guard.canActivate(httpContext(user) as never),
      (err: unknown) => {
        assert.ok(err instanceof ForbiddenException);
        const body = err.getResponse() as { error?: { code?: string } };
        assert.equal(body.error?.code, 'FORBIDDEN_ROLE');
        return true;
      },
    );
  });

  it('allows clients:self:read via RequireAnyPermissions', () => {
    const reflector = {
      getAllAndOverride: (key: string) => {
        if (key === REQUIRE_ANY_PERMISSIONS_KEY) {
          return ['clients:read', 'clients:self:read'];
        }
        return undefined;
      },
    } as unknown as Reflector;
    const guard = new PermissionsGuard(reflector, new PermissionsService());
    const user: RequestUser = {
      userId: 'u3',
      email: 'client@dev.local',
      roleCode: 'client',
      clientId: 'c1',
      isPlatformAdmin: false,
    };
    assert.equal(guard.canActivate(httpContext(user) as never), true);
  });
});
