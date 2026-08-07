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
import { CommentsService } from './comments.service';

@Controller('api/v1/comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get()
  @RequirePermissions('comments:read')
  async list(
    @CurrentUser() user: RequestUser,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
  ) {
    const page = Math.max(1, Number(pageRaw) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(pageSizeRaw) || 50));
    return this.commentsService.list(
      { roleCode: user.roleCode },
      entityType,
      entityId,
      page,
      pageSize,
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('comments:write')
  async create(
    @CurrentUser() user: RequestUser,
    @Body()
    body: { entityType?: string; entityId?: string; body?: string },
  ) {
    const data = await this.commentsService.create(
      { userId: user.userId, roleCode: user.roleCode },
      body,
    );
    return { data };
  }
}
