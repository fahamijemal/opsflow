import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PermissionCode } from '@opsflow/shared';
import type { RequestUser } from './current-user.decorator';
import {
  REQUIRE_ANY_PERMISSIONS_KEY,
  REQUIRE_PERMISSIONS_KEY,
  REQUIRE_PLATFORM_ADMIN_KEY,
} from './require-permissions.decorator';
import { PermissionsService } from './permissions.service';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissionsService: PermissionsService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const requirePlatformAdmin = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_PLATFORM_ADMIN_KEY,
      [context.getHandler(), context.getClass()],
    );
    const requiredPermissions = this.reflector.getAllAndOverride<
      PermissionCode[] | undefined
    >(REQUIRE_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);
    const requiredAnyPermissions = this.reflector.getAllAndOverride<
      PermissionCode[] | undefined
    >(REQUIRE_ANY_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    if (
      !requirePlatformAdmin &&
      !requiredPermissions?.length &&
      !requiredAnyPermissions?.length
    ) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{ user?: RequestUser }>();
    const user = request.user;
    if (!user) {
      throw new ForbiddenException({
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient permissions',
        },
      });
    }

    if (requirePlatformAdmin && !user.isPlatformAdmin) {
      throw new ForbiddenException({
        error: {
          code: 'FORBIDDEN',
          message: 'Platform admin required',
        },
      });
    }

    const granted = this.permissionsService.getPermissionsForRole(
      user.roleCode,
    );

    if (requiredPermissions?.length) {
      const missing = requiredPermissions.filter((p) => !granted.includes(p));
      if (missing.length > 0) {
        throw new ForbiddenException({
          error: {
            code: 'FORBIDDEN_ROLE',
            message: 'Insufficient permissions',
            details: {
              required: missing,
              requiredRole: this.permissionsService.requiredRoleFor(missing),
            },
          },
        });
      }
    }

    if (requiredAnyPermissions?.length) {
      const ok = requiredAnyPermissions.some((p) => granted.includes(p));
      if (!ok) {
        throw new ForbiddenException({
          error: {
            code: 'FORBIDDEN_ROLE',
            message: 'Insufficient permissions',
            details: {
              requiredAny: requiredAnyPermissions,
              requiredRole: this.permissionsService.requiredRoleFor(
                requiredAnyPermissions,
              ),
            },
          },
        });
      }
    }

    return true;
  }
}
