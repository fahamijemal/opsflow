import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isStaffAssignableRoleCode, isUserStatusPatch } from '@opsflow/shared';
import type {
  AuthUserDto,
  ChangePasswordRequest,
  CreateUserRequest,
  InviteUserRequest,
  InviteUserResponse,
  LoginActivityDto,
  PaginatedMeta,
  StaffAssignableRoleCode,
  UpdateMeRequest,
  UpdateUserRequest,
  UserStatus,
  UserStatusPatch,
} from '@opsflow/shared';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../foundation/audit/audit.service';
import { AuthService } from '../foundation/auth/auth.service';
import { MailService } from '../foundation/mail/mail.service';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function tokenLookupKey(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

function buildActivationUrl(rawToken: string): string {
  const path = `/activate?token=${encodeURIComponent(rawToken)}`;
  const origin = process.env.WEB_ORIGIN?.trim().replace(/\/$/, '');
  return origin ? `${origin}${path}` : path;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    private readonly auditService: AuditService,
    private readonly mailService: MailService,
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

  async invite(
    actorUserId: string,
    body: InviteUserRequest,
  ): Promise<InviteUserResponse> {
    const email = body.email?.trim().toLowerCase();
    const displayName = (body.name ?? body.displayName)?.trim();
    const roleCode = this.parseRequiredRole(body.roleCode);
    const phone = this.optionalText(body.phone);
    const department = this.optionalText(body.department);

    if (!email || !displayName) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'email, name (or displayName), and roleCode are required',
        },
      });
    }

    const unusablePassword = randomBytes(32).toString('hex');
    const passwordHash = await argon2.hash(unusablePassword, {
      type: argon2.argon2id,
    });

    try {
      const user = await this.prisma.user.create({
        data: {
          email,
          displayName,
          passwordHash,
          phone,
          department,
          role: roleCode,
          status: 'invited',
          isPlatformAdmin: false,
        },
      });

      const invite = await this.createInviteToken(user.id, actorUserId);
      const activationUrl = buildActivationUrl(invite.rawToken);
      const emailSent = await this.mailService.sendInviteEmail({
        to: email,
        displayName,
        activationUrl,
        expiresAt: invite.expiresAt,
      });

      await this.auditService.record({
        actorUserId,
        action: 'user.invited',
        resourceType: 'user',
        resourceId: user.id,
        metadata: { email, roleCode, displayName, emailSent },
      });

      return {
        user: this.authService.toAuthUserDto(user),
        activationUrl,
        expiresAt: invite.expiresAt.toISOString(),
        emailSent,
      };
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

  async resendInvite(
    actorUserId: string,
    userId: string,
  ): Promise<InviteUserResponse> {
    const user = await this.findUser(userId);
    if (user.status !== 'invited') {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Only invited users can receive a resent invite',
        },
      });
    }

    await this.prisma.userInvite.deleteMany({
      where: { userId, usedAt: null },
    });

    const invite = await this.createInviteToken(user.id, actorUserId);
    const activationUrl = buildActivationUrl(invite.rawToken);
    const emailSent = await this.mailService.sendInviteEmail({
      to: user.email,
      displayName: user.displayName,
      activationUrl,
      expiresAt: invite.expiresAt,
    });

    await this.auditService.record({
      actorUserId,
      action: 'user.invite_resent',
      resourceType: 'user',
      resourceId: user.id,
      metadata: { email: user.email, emailSent },
    });

    return {
      user: this.authService.toAuthUserDto(user),
      activationUrl,
      expiresAt: invite.expiresAt.toISOString(),
      emailSent,
    };
  }

  async updateRole(
    actorUserId: string,
    id: string,
    roleCode: StaffAssignableRoleCode,
  ): Promise<AuthUserDto> {
    await this.findUser(id);
    if (!isStaffAssignableRoleCode(roleCode)) {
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
    status: UserStatus | UserStatusPatch,
  ): Promise<AuthUserDto> {
    if (actorUserId === id) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'You cannot change your own status',
        },
      });
    }
    if (!isUserStatusPatch(status)) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'status must be active or inactive',
        },
      });
    }

    const existing = await this.findUser(id);
    if (existing.status === 'invited' && status === 'active') {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message:
            'Invited users must activate via invite token (or set a password first)',
        },
      });
    }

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

  private async createInviteToken(userId: string, createdByUserId: string) {
    const rawToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
    const tokenHash = await argon2.hash(rawToken, { type: argon2.argon2id });
    await this.prisma.userInvite.create({
      data: {
        userId,
        createdByUserId,
        tokenLookup: tokenLookupKey(rawToken),
        tokenHash,
        expiresAt,
      },
    });
    return { rawToken, expiresAt };
  }

  private parseRequiredRole(
    roleCode: StaffAssignableRoleCode | null | undefined,
  ): StaffAssignableRoleCode {
    if (!isStaffAssignableRoleCode(roleCode)) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'roleCode must be admin, manager, or staff',
        },
      });
    }
    return roleCode;
  }

  private parseOptionalRole(
    roleCode: StaffAssignableRoleCode | null | undefined,
  ): StaffAssignableRoleCode | null {
    if (roleCode === undefined || roleCode === null) {
      return null;
    }
    if (!isStaffAssignableRoleCode(roleCode)) {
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
