import { Injectable } from '@nestjs/common';
import {
  getPermissionsForRole as matrixPermissions,
  requiredRoleFor,
} from '@opsflow/config';
import type { PermissionCode, RoleCode } from '@opsflow/shared';

@Injectable()
export class PermissionsService {
  getPermissionsForRole(
    roleCode: RoleCode | string | null | undefined,
  ): PermissionCode[] {
    return matrixPermissions(roleCode) as PermissionCode[];
  }

  requiredRoleFor(permissions: PermissionCode[]): RoleCode | null {
    return requiredRoleFor(permissions);
  }
}
