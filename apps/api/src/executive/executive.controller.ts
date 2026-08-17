import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import {
  CurrentUser,
  type RequestUser,
} from '../foundation/auth/current-user.decorator';
import { RequirePermissions } from '../foundation/auth/require-permissions.decorator';
import { ExecutiveService } from './executive.service';

@Controller('api/v1/executive')
export class ExecutiveController {
  constructor(private readonly executiveService: ExecutiveService) {}

  @Get('summary')
  @RequirePermissions('executive:read')
  async summary() {
    const data = await this.executiveService.getSummary();
    return { data };
  }

  @Get('flags')
  @RequirePermissions('executive:read')
  async flags() {
    const data = await this.executiveService.getFlags();
    return { data };
  }

  @Get('notes')
  @RequirePermissions('executive:read')
  async listNotes(
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
  ) {
    const data = await this.executiveService.listNotes(entityType, entityId);
    return { data };
  }

  @Post('notes')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('executive:write')
  async createNote(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      linkedEntityType?: string;
      linkedEntityId?: string;
      note?: string;
    },
  ) {
    const data = await this.executiveService.createNote(user.userId, body);
    return { data };
  }
}
