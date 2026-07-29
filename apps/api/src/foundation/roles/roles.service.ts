import { Injectable } from '@nestjs/common';
import { listMatrixRoles } from '@opsflow/config';
import type { PermissionCode, RoleDto } from '@opsflow/shared';

@Injectable()
export class RolesService {
  list(): RoleDto[] {
    return listMatrixRoles().map((role) => ({
      id: role.id,
      code: role.code,
      name: role.name,
      permissions: role.permissions as PermissionCode[],
    }));
  }
}
