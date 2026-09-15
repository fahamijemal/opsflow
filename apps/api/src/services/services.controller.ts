import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { RequirePermissions } from '../foundation/auth/require-permissions.decorator';
import { CurrentUser, type RequestUser } from '../foundation/auth/current-user.decorator';
import { ServicesService } from './services.service';

@Controller('api/v1/services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Get()
  @RequirePermissions('services:read')
  async list(
    @CurrentUser() user: RequestUser,
    @Query('q') q?: string,
    @Query('status') status?: string,
  ) {
    return this.servicesService.listServices(user, { q, status });
  }

  @Get(':id')
  @RequirePermissions('services:read')
  async getById(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const data = await this.servicesService.getService(id, user);
    return { data };
  }

  @Post()
  @RequirePermissions('services:write')
  async create(@Body() body: any) {
    const data = await this.servicesService.createService(body);
    return { data };
  }

  @Patch(':id')
  @RequirePermissions('services:write')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: any,
  ) {
    const data = await this.servicesService.patchService(id, body);
    return { data };
  }
}
