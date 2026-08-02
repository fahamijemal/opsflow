import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { RequirePermissions } from '../foundation/auth/require-permissions.decorator';
import { PropertiesService } from './properties.service';

@Controller('api/v1/properties')
export class PropertiesController {
  constructor(private readonly propertiesService: PropertiesService) {}

  @Get()
  @RequirePermissions('properties:read')
  async list(
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
    @Query('status') status?: string,
    @Query('type') type?: string,
    @Query('q') q?: string,
    @Query('createdFrom') createdFrom?: string,
    @Query('createdTo') createdTo?: string,
    @Query('sort') sort?: string,
    @Query('order') order?: string,
  ) {
    const page = Math.max(1, Number(pageRaw) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(pageSizeRaw) || 20));
    return this.propertiesService.list(page, pageSize, {
      status,
      type,
      q,
      createdFrom,
      createdTo,
      sort,
      order,
    });
  }

  @Get(':id')
  @RequirePermissions('properties:read')
  async getById(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.propertiesService.getById(id);
    return { data };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('properties:write')
  async create(
    @Body()
    body: {
      name?: string;
      address?: string;
      type?: string;
      size?: number | string;
      status?: string;
    },
  ) {
    const data = await this.propertiesService.create(body);
    return { data };
  }


  @Post(':id/occupancy')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('properties:write')
  async createOccupancy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body()
    body: {
      clientId?: string;
      startDate?: string;
      endDate?: string | null;
      notes?: string | null;
    },
  ) {
    const data = await this.propertiesService.createOccupancy(id, body);
    return { data };
  }

  @Post(':id/maintenance')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('properties:maintenance:write')
  async createMaintenance(
    @Param('id', ParseUUIDPipe) id: string,
    @Body()
    body: {
      description?: string;
      status?: string;
      priority?: string;
      assignedTo?: string | null;
    },
  ) {
    const data = await this.propertiesService.createMaintenance(id, body);
    return { data };
  }

  @Patch(':id')
  @RequirePermissions('properties:write')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body()
    body: {
      name?: string;
      address?: string;
      type?: string;
      size?: number | string;
      status?: string;
    },
  ) {
    const data = await this.propertiesService.update(id, body);
    return { data };
  }

  @Delete(':id')
  @RequirePermissions('properties:delete')
  async archive(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.propertiesService.archive(id);
    return { data };
  }
}
