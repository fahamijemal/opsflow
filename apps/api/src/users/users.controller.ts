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
import type {
  ChangePasswordRequest,
  CreateUserRequest,
  InviteUserRequest,
  UpdateMeRequest,
  UpdateUserRequest,
  UpdateUserRoleRequest,
  UpdateUserStatusRequest,
} from '@opsflow/shared';
import {
  CurrentUser,
  type RequestUser,
} from '../foundation/auth/current-user.decorator';
import { PermissionsService } from '../foundation/auth/permissions.service';
import { RequirePermissions } from '../foundation/auth/require-permissions.decorator';
import { UsersService } from './users.service';

@Controller('api/v1/users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly permissionsService: PermissionsService,
  ) {}

  @Get()
  @RequirePermissions('users:read')
  async list(
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
  ) {
    const page = Math.max(1, Number(pageRaw) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(pageSizeRaw) || 20));
    return this.usersService.list(page, pageSize);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('users:write')
  async create(
    @CurrentUser() user: RequestUser,
    @Body() body: CreateUserRequest,
  ) {
    const data = await this.usersService.create(user.userId, body);
    return { data };
  }

  @Post('invite')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('users:write')
  async invite(
    @CurrentUser() user: RequestUser,
    @Body() body: InviteUserRequest,
  ) {
    const data = await this.usersService.invite(user.userId, body);
    return { data };
  }

  @Patch('me')
  async updateMe(
    @CurrentUser() user: RequestUser,
    @Body() body: UpdateMeRequest,
  ) {
    const data = await this.usersService.updateMe(user.userId, body);
    return { data };
  }

  @Patch('me/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(@CurrentUser() user: RequestUser, @Body() body: ChangePasswordRequest): Promise<void> {
    await this.usersService.changePassword(user.userId, body);
  }

  @Get(':id/login-activity')
  async listLoginActivity(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
  ) {
    this.assertCanReadUser(user, id);
    const page = Math.max(1, Number(pageRaw) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(pageSizeRaw) || 20));
    return this.usersService.listLoginActivity(id, page, pageSize);
  }

  @Post(':id/resend-invite')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('users:write')
  async resendInvite(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const data = await this.usersService.resendInvite(user.userId, id);
    return { data };
  }

  @Get(':id')
  async getById(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    this.assertCanReadUser(user, id);
    const data = await this.usersService.getById(id);
    return { data };
  }

  @Patch(':id/role')
  @RequirePermissions('users:write')
  async updateRole(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateUserRoleRequest,
  ) {
    const data = await this.usersService.updateRole(
      user.userId,
      id,
      body.roleCode,
    );
    return { data };
  }

  @Patch(':id/status')
  @RequirePermissions('users:write')
  async updateStatus(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateUserStatusRequest,
  ) {
    const data = await this.usersService.updateStatus(
      user.userId,
      id,
      body.status,
    );
    return { data };
  }

  @Patch(':id')
  @RequirePermissions('users:write')
  async update(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateUserRequest,
  ) {
    const data = await this.usersService.update(user.userId, id, body);
    return { data };
  }

  private assertCanReadUser(user: RequestUser, id: string) {
    if (user.userId === id) {
      return;
    }
    const granted = this.permissionsService.getPermissionsForRole(user.roleCode);
    if (!granted.includes('users:read')) {
      throw new ForbiddenException({
        error: {
          code: 'FORBIDDEN_ROLE',
          message: 'Insufficient permissions',
          details: {
            required: ['users:read'],
            requiredRole: this.permissionsService.requiredRoleFor(['users:read']),
          },
        },
      });
    }
  }
}
