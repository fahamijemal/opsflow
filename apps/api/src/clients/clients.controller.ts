import {
  Body,
  Controller,
  ForbiddenException,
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
import {
  RequireAnyPermissions,
  RequirePermissions,
} from '../foundation/auth/require-permissions.decorator';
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
  @RequireAnyPermissions('clients:read', 'clients:self:read')
  async getById(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const access = this.assertClientAccess(
      user,
      id,
      'clients:read',
      'clients:self:read',
    );
    const data = await this.clientsService.getById(id, {
      omitNotes: access === 'self',
    });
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
      address?: string | null;
      city?: string | null;
      country?: string | null;
      companyName?: string | null;
      jobTitle?: string | null;
      notes?: string | null;
      website?: string | null;
      assignedManagerUserId?: string | null;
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
  @RequireAnyPermissions('clients:write', 'clients:self:write')
  async update(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body()
    body: {
      name?: string;
      type?: string;
      email?: string;
      phone?: string | null;
      status?: string;
      address?: string | null;
      city?: string | null;
      country?: string | null;
      companyName?: string | null;
      jobTitle?: string | null;
      notes?: string | null;
      website?: string | null;
      assignedManagerUserId?: string | null;
    },
  ) {
    const access = this.assertClientAccess(
      user,
      id,
      'clients:write',
      'clients:self:write',
    );
    const data = await this.clientsService.update(id, body, {
      selfUpdate: access === 'self',
    });
    return { data };
  }

  private assertClientAccess(
    user: RequestUser,
    clientId: string,
    staffPermission: 'clients:read' | 'clients:write',
    selfPermission: 'clients:self:read' | 'clients:self:write',
  ): 'staff' | 'self' {
    const { getPermissionsForRole } = require('@opsflow/config') as {
      getPermissionsForRole: (role: string | null) => string[];
    };
    const granted = getPermissionsForRole(user.roleCode);
    if (granted.includes(staffPermission)) {
      return 'staff';
    }
    if (
      granted.includes(selfPermission) &&
      user.clientId &&
      user.clientId === clientId
    ) {
      return 'self';
    }
    throw new ForbiddenException({
      error: {
        code: 'FORBIDDEN',
        message: 'Insufficient permissions for this client',
      },
    });
  }
}
