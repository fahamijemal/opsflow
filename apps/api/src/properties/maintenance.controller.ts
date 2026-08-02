import { Body, Controller, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { RequirePermissions } from '../foundation/auth/require-permissions.decorator';
import { PropertiesService } from './properties.service';

@Controller('api/v1/maintenance')
export class MaintenanceController {
  constructor(private readonly propertiesService: PropertiesService) {}

  @Patch(':id')
  @RequirePermissions('properties:write')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body()
    body: {
      description?: string;
      status?: string;
      priority?: string;
      assignedTo?: string | null;
    },
  ) {
    const data = await this.propertiesService.updateMaintenance(id, body);
    return { data };
  }
}
