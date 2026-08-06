import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import { RequirePermissions } from '../foundation/auth/require-permissions.decorator';
import { WorkflowsService } from './workflows.service';

@Controller('api/v1/workflows/templates')
export class WorkflowsTemplatesController {
  constructor(private readonly workflowsService: WorkflowsService) {}

  @Get()
  @RequirePermissions('workflows:read')
  async list(
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
  ) {
    const page = Math.max(1, Number(pageRaw) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(pageSizeRaw) || 20));
    return this.workflowsService.listTemplates(page, pageSize);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('workflows:templates:write')
  async create(
    @Body() body: { name?: string; stages?: unknown },
  ) {
    const data = await this.workflowsService.createTemplate(body);
    return { data };
  }
}
