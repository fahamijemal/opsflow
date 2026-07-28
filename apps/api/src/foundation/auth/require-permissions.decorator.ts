import { SetMetadata } from '@nestjs/common';
import type { PermissionCode } from '@opsflow/shared';

export const REQUIRE_PERMISSIONS_KEY = 'require_permissions';

export const RequirePermissions = (...permissions: PermissionCode[]) =>
  SetMetadata(REQUIRE_PERMISSIONS_KEY, permissions);

export const REQUIRE_PLATFORM_ADMIN_KEY = 'require_platform_admin';

export const RequirePlatformAdmin = () =>
  SetMetadata(REQUIRE_PLATFORM_ADMIN_KEY, true);
