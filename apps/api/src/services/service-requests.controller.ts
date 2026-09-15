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
import { RequirePermissions } from '../foundation/auth/require-permissions.decorator';
import {
  CurrentUser,
  type RequestUser,
} from '../foundation/auth/current-user.decorator';
import { ServiceRequestsService } from './service-requests.service';

@Controller('api/v1/service-requests')
export class ServiceRequestsController {
  constructor(private readonly serviceRequestsService: ServiceRequestsService) {}

  @Get()
  @RequirePermissions('service-requests:read')
  async list(
    @CurrentUser() user: RequestUser,
    @Query('status') status?: string,
    @Query('assignedTo') assignedTo?: string,
    @Query('assignedToMe') assignedToMe?: string,
    @Query('slaState') slaState?: string,
    @Query('clientId') clientId?: string,
  ) {
    return this.serviceRequestsService.listServiceRequests(user, {
      status,
      slaState,
      clientId,
      assignedToMe: assignedTo === 'me' || assignedToMe === 'true',
    });
  }

  @Get(':id')
  @RequirePermissions('service-requests:read')
  async getById(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const data = await this.serviceRequestsService.getServiceRequest(id, user);
    return { data };
  }

  @Get(':id/comments')
  @RequirePermissions('service-requests:comment')
  async listComments(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.serviceRequestsService.listComments(id, user);
  }

  @Post(':id/comments')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('service-requests:comment')
  async createComment(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { body?: string },
  ) {
    const data = await this.serviceRequestsService.createComment(id, user, body ?? {});
    return { data };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('service-requests:write')
  async create(@CurrentUser() user: RequestUser, @Body() body: any) {
    const data = await this.serviceRequestsService.createServiceRequest(user, body);
    return { data };
  }

  @Patch(':id')
  @RequirePermissions('service-requests:write')
  async update(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: any,
  ) {
    const data = await this.serviceRequestsService.patchServiceRequest(id, user, body);
    return { data };
  }
}
