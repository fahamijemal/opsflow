import { Controller, Get } from '@nestjs/common';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { RolesService } from './roles.service';

@Controller('api/v1/roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequirePermissions('roles:read')
  async list() {
    const data = await this.rolesService.list();
    return { data };
  }
}
