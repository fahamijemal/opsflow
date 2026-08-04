import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  CurrentUser,
  type RequestUser,
} from '../foundation/auth/current-user.decorator';
import { RequirePermissions } from '../foundation/auth/require-permissions.decorator';
import { ClientsService } from './clients.service';

@Controller('api/v1/clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Get()
  @RequirePermissions('clients:read')
  async list(
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('sort') sort?: string,
    @Query('order') order?: string,
  ) {
    const page = Math.max(1, Number(pageRaw) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(pageSizeRaw) || 20));
    return this.clientsService.list(page, pageSize, {
      q,
      status,
      sort,
      order,
    });
  }

  @Get(':id')
  @RequirePermissions('clients:read')
  async getById(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.clientsService.getById(id);
    return { data };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('clients:write')
  async create(
    @Body()
    body: {
      name?: string;
      type?: string;
      email?: string;
      phone?: string | null;
      status?: string;
    },
  ) {
    const data = await this.clientsService.create(body);
    return { data };
  }

  @Post(':id/contact-log')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('clients:contact:write')
  async addContactLog(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { type?: string; notes?: string },
  ) {
    const data = await this.clientsService.addContactLog(
      id,
      user.userId,
      body,
    );
    return { data };
  }

  @Patch(':id')
  @RequirePermissions('clients:write')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body()
    body: {
      name?: string;
      type?: string;
      email?: string;
      phone?: string | null;
      status?: string;
    },
  ) {
    const data = await this.clientsService.update(id, body);
    return { data };
  }
}
