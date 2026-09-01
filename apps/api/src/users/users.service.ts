import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AuthUserDto,
  ChangePasswordRequest,
  CreateUserRequest,
  LoginActivityDto,
  PaginatedMeta,
  RoleCode,
  UpdateMeRequest,
  UpdateUserRequest,
  UserStatus,
} from '@opsflow/shared';
import { isRoleCode, isUserStatus } from '@opsflow/shared';
import * as argon2 from 'argon2';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../foundation/audit/audit.service';
import { AuthService } from '../foundation/auth/auth.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    private readonly auditService: AuditService,
  ) {}

  async list(
    page: number,
    pageSize: number,
  ): Promise<{ data: AuthUserDto[]; meta: PaginatedMeta }> {
    const [total, users] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.findMany({
        orderBy: { createdAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: users.map((u) => this.authService.toAuthUserDto(u)),
      meta: { page, pageSize, total },
    };
  }

  async getById(id: string): Promise<AuthUserDto> {
    const user = await this.findUser(id);
    return this.authService.toAuthUserDto(user);
  }

  async listLoginActivity(
    userId: string,
    page: number,
    pageSize: number,
  ): Promise<{ data: LoginActivityDto[]; meta: PaginatedMeta }> {
    await this.findUser(userId);
    const [total, rows] = await Promise.all([
      this.prisma.loginActivity.count({ where: { userId } }),
      this.prisma.loginActivity.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      data: rows.map((row) => this.authService.toLoginActivityDto(row)),
      meta: { page, pageSize, total },
    };
  }

  async create(
    actorUserId: string,
    body: CreateUserRequest,
  ): Promise<AuthUserDto> {
    const email = body.email?.trim().toLowerCase();
    const displayName = (body.name ?? body.displayName)?.trim();
    const password = body.password;
    const roleCode = this.parseOptionalRole(body.roleCode);
    const phone = this.optionalText(body.phone);
    const department = this.optionalText(body.department);

    if (!email || !displayName || !password) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'email, password, and name (or displayName) are required',
        },
      });
    }
    if (password.length < 8) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'password must be at least 8 characters',
        },
      });
    }

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

    try {
      const user = await this.prisma.user.create({
        data: {
          email,
          displayName,
          passwordHash,
          phone,
          department,
          role: roleCode,
          status: 'active',
          isPlatformAdmin: false,
        },
      });

      await this.auditService.record({
        actorUserId,
        action: 'user.created',
        resourceType: 'user',
        resourceId: user.id,
        metadata: { email, roleCode, displayName },
      });

      return this.authService.toAuthUserDto(user);
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException({
          error: {
            code: 'EMAIL_TAKEN',
            message: 'A user with this email already exists',
          },
        });
      }
      throw err;
    }
  }

  async update(
    actorUserId: string,
    id: string,
    body: UpdateUserRequest,
  ): Promise<AuthUserDto> {
    await this.findUser(id);

    const data: Prisma.UserUpdateInput = {};
    const changedFields: string[] = [];

    const nextName = body.name ?? body.displayName;
    if (nextName !== undefined) {
      const displayName = nextName.trim();
      if (!displayName) {
        throw new BadRequestException({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'name cannot be empty',
          },
        });
      }
      data.displayName = displayName;
      changedFields.push('displayName');
    }

    if (body.phone !== undefined) {
      data.phone = this.optionalText(body.phone);
      changedFields.push('phone');
    }

    if (body.department !== undefined) {
      data.department = this.optionalText(body.department);
      changedFields.push('department');
    }

    if (body.password !== undefined) {
      if (body.password.length < 8) {
        throw new BadRequestException({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'password must be at least 8 characters',
          },
        });
      }
      data.passwordHash = await argon2.hash(body.password, {
        type: argon2.argon2id,
      });
      changedFields.push('password');
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'At least one field is required',
        },
      });
    }

    const user = await this.prisma.user.update({
      where: { id },
      data,
    });

    await this.auditService.record({
      actorUserId,
      action: 'user.updated',
      resourceType: 'user',
      resourceId: user.id,
      metadata: { changedFields },
    });

    return this.authService.toAuthUserDto(user);
  }

  async updateMe(
    userId: string,
    body: UpdateMeRequest,
  ): Promise<AuthUserDto> {
    return this.update(userId, userId, {
      name: body.name,
      displayName: body.displayName,
      phone: body.phone,
      department: body.department,
    });
  }

  async changePassword(userId: string, body: ChangePasswordRequest): Promise<void> {
    if (!body.currentPassword || !body.newPassword) throw new BadRequestException({ error: { code: 'VALIDATION_ERROR', message: 'currentPassword and newPassword are required' } });
    if (body.newPassword.length < 8) throw new BadRequestException({ error: { code: 'VALIDATION_ERROR', message: 'newPassword must be at least 8 characters' } });
    const user = await this.findUser(userId);
    if (!(await argon2.verify(user.passwordHash, body.currentPassword))) throw new BadRequestException({ error: { code: 'INVALID_CURRENT_PASSWORD', message: 'Current password is incorrect' } });
    const passwordHash = await argon2.hash(body.newPassword, { type: argon2.argon2id });
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    await this.auditService.record({ actorUserId: userId, action: 'user.password_changed', resourceType: 'user', resourceId: userId, metadata: {} });
  }

  async updateRole(
    actorUserId: string,
    id: string,
    roleCode: RoleCode,
  ): Promise<AuthUserDto> {
    await this.findUser(id);
    if (!isRoleCode(roleCode)) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'roleCode must be admin, manager, or staff',
        },
      });
    }

    const user = await this.prisma.user.update({
      where: { id },
      data: { role: roleCode },
    });

    await this.auditService.record({
      actorUserId,
      action: 'user.updated',
      resourceType: 'user',
      resourceId: user.id,
      metadata: { changedFields: ['roleCode'], roleCode },
    });

    return this.authService.toAuthUserDto(user);
  }

  async updateStatus(
    actorUserId: string,
    id: string,
    status: UserStatus,
  ): Promise<AuthUserDto> {
    if (actorUserId === id) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'You cannot change your own status',
        },
      });
    }
    if (!isUserStatus(status)) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'status must be active or inactive',
        },
      });
    }

    await this.findUser(id);

    const user = await this.prisma.user.update({
      where: { id },
      data: { status },
    });

    await this.auditService.record({
      actorUserId,
      action: 'user.updated',
      resourceType: 'user',
      resourceId: user.id,
      metadata: { changedFields: ['status'], status },
    });

    return this.authService.toAuthUserDto(user);
  }

  private parseOptionalRole(
    roleCode: RoleCode | null | undefined,
  ): RoleCode | null {
    if (roleCode === undefined || roleCode === null) {
      return null;
    }
    if (!isRoleCode(roleCode)) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'roleCode must be admin, manager, or staff',
        },
      });
    }
    return roleCode;
  }

  private optionalText(value: string | null | undefined): string | null {
    if (value === undefined || value === null) {
      return null;
    }
    const trimmed = value.trim();
    return trimmed.length ? trimmed : null;
  }

  private async findUser(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException({
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found',
        },
      });
    }
    return user;
  }
}
