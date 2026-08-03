import { Body, Controller, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { RequirePermissions } from '../foundation/auth/require-permissions.decorator';
import { PropertiesService } from './properties.service';

@Controller('api/v1/occupancy')
export class OccupancyController {
  constructor(private readonly propertiesService: PropertiesService) {}

  @Patch(':id')
  @RequirePermissions('properties:write')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body()
    body: {
      clientId?: string;
      startDate?: string;
      endDate?: string | null;
      notes?: string | null;
    },
  ) {
    const data = await this.propertiesService.updateOccupancy(id, body);
    return { data };
  }
}
