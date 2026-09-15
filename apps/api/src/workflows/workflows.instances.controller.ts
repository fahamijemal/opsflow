import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  CurrentUser,
  type RequestUser,
} from '../foundation/auth/current-user.decorator';
import { RequirePermissions } from '../foundation/auth/require-permissions.decorator';
import { WorkflowsService } from './workflows.service';

@Controller('api/v1/workflows/instances')
export class WorkflowsInstancesController {
  constructor(private readonly workflowsService: WorkflowsService) {}

  @Get()
  @RequirePermissions('workflows:read')
  async list(
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
  ) {
    const page = Math.max(1, Number(pageRaw) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(pageSizeRaw) || 20));
    return this.workflowsService.listInstances(page, pageSize);
  }

  @Get(':id')
  @RequirePermissions('workflows:read')
  async getById(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.workflowsService.getInstance(id);
    return { data };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('workflows:instances:write')
  async start(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      templateId?: string;
      linkedEntityType?: string;
      linkedEntityId?: string;
    },
  ) {
    const data = await this.workflowsService.startInstance(user.userId, body);
    return { data };
  }

  @Post(':id/advance')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('workflows:read')
  async advance(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { comment?: string | null },
  ) {
    const data = await this.workflowsService.advance(
      id,
      { userId: user.userId, roleCode: user.roleCode, clientId: user.clientId },
      body ?? {},
    );
    return { data };
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('workflows:read')
  async reject(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { toStageKey?: string; comment?: string | null },
  ) {
    const data = await this.workflowsService.reject(
      id,
      { userId: user.userId, roleCode: user.roleCode, clientId: user.clientId },
      body ?? {},
    );
    return { data };
  }

  @Post(':id/reassign')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('workflows:instances:write')
  async reassign(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { assigneeUserId?: string; assigneeRole?: string },
  ) {
    const data = await this.workflowsService.reassign(
      id,
      { userId: user.userId, roleCode: user.roleCode, clientId: user.clientId },
      body ?? {},
    );
    return { data };
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('workflows:instances:write')
  async cancel(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { comment?: string | null },
  ) {
    const data = await this.workflowsService.cancel(
      id,
      { userId: user.userId, roleCode: user.roleCode, clientId: user.clientId },
      body ?? {},
    );
    return { data };
  }
}
