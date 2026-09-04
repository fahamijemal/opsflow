import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getPermissionsForRole } from '@opsflow/config';
import type {
  ActivatePreviewDto,
  AuthUserDto,
  LoginActivityDto,
  LoginResponseData,
  PermissionCode,
  RoleCode,
  UserStatus,
} from '@opsflow/shared';
import { isRoleCode, isUserStatus } from '@opsflow/shared';
import * as argon2 from 'argon2';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { JwtAccessPayload } from './jwt.config';
import { expiresInToSeconds, resolveJwtExpiresIn } from './jwt.config';

function tokenLookupKey(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

function isBlockedLoginStatus(status: string): boolean {
  return status === 'inactive' || status === 'invited';
}

export type AuthUserRow = {
  id: string;
  email: string;
  displayName: string;
  phone: string | null;
  department: string | null;
  isPlatformAdmin: boolean;
  role: string | null;
  status: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
  ) {}

  async login(
    email: string,
    password: string,
    ipAddress?: string | null,
  ): Promise<LoginResponseData> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    const valid =
      !!user && (await argon2.verify(user.passwordHash, password));

    if (user) {
      await this.recordLoginActivity(
        user.id,
        valid && !isBlockedLoginStatus(user.status),
        ipAddress,
      );
    }

    if (!valid || !user) {
      throw new UnauthorizedException({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        },
      });
    }

    if (isBlockedLoginStatus(user.status)) {
      throw new UnauthorizedException({
        error: {
          code: 'USER_INACTIVE',
          message:
            user.status === 'invited'
              ? 'User account is not activated'
              : 'User account is inactive',
        },
      });
    }

    return this.issueSession(user);
  }

  async me(userId: string): Promise<AuthUserDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw new UnauthorizedException({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or missing authentication token',
        },
      });
    }
    if (isBlockedLoginStatus(user.status)) {
      throw new UnauthorizedException({
        error: {
          code: 'USER_INACTIVE',
          message:
            user.status === 'invited'
              ? 'User account is not activated'
              : 'User account is inactive',
        },
      });
    }
    return this.toAuthUserDto(user);
  }

  async previewActivate(token: string): Promise<ActivatePreviewDto> {
    const invite = await this.findOpenInvite(token);
    const user = invite.user;
    return {
      name: user.displayName,
      email: user.email,
      roleCode: isRoleCode(user.role) ? user.role : null,
      expiresAt: invite.expiresAt.toISOString(),
    };
  }

  async activate(token: string, password: string): Promise<LoginResponseData> {
    if (!password || password.length < 8) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'password must be at least 8 characters',
        },
      });
    }

    const invite = await this.findOpenInvite(token);
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

    const user = await this.prisma.$transaction(async (tx) => {
      await tx.userInvite.update({
        where: { id: invite.id },
        data: { usedAt: new Date() },
      });
      return tx.user.update({
        where: { id: invite.userId },
        data: { passwordHash, status: 'active' },
      });
    });

    await this.auditService.record({
      actorUserId: user.id,
      action: 'user.activated',
      resourceType: 'user',
      resourceId: user.id,
      metadata: { email: user.email },
    });

    return this.issueSession(user);
  }

  toLoginActivityDto(row: {
    id: string;
    userId: string;
    success: boolean;
    ipAddress: string | null;
    createdAt: Date;
  }): LoginActivityDto {
    return {
      id: row.id,
      userId: row.userId,
      success: row.success,
      ipAddress: row.ipAddress,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private async issueSession(user: AuthUserRow): Promise<LoginResponseData> {
    const authUser = this.toAuthUserDto(user);
    const expiresInConfig = resolveJwtExpiresIn();
    const expiresIn = expiresInToSeconds(expiresInConfig);
    const payload: JwtAccessPayload = {
      sub: user.id,
      email: user.email,
      roleCode: authUser.roleCode ?? '',
      isPlatformAdmin: authUser.isPlatformAdmin,
    };
    const accessToken = await this.jwtService.signAsync(payload, {
      expiresIn,
    });

    await this.auditService.record({
      actorUserId: user.id,
      action: 'auth.login',
      resourceType: 'session',
      resourceId: user.id,
      metadata: { email: user.email },
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn,
      user: authUser,
    };
  }

  private async findOpenInvite(rawToken: string) {
    const trimmed = rawToken?.trim();
    if (!trimmed) {
      throw new BadRequestException({
        error: {
          code: 'INVITE_INVALID',
          message: 'Invite token is invalid or expired',
        },
      });
    }

    const invite = await this.prisma.userInvite.findUnique({
      where: { tokenLookup: tokenLookupKey(trimmed) },
      include: { user: true },
    });

    if (
      !invite ||
      invite.usedAt ||
      invite.expiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException({
        error: {
          code: 'INVITE_INVALID',
          message: 'Invite token is invalid or expired',
        },
      });
    }

    const matches = await argon2.verify(invite.tokenHash, trimmed);
    if (!matches || invite.user.status !== 'invited') {
      throw new BadRequestException({
        error: {
          code: 'INVITE_INVALID',
          message: 'Invite token is invalid or expired',
        },
      });
    }

    return invite;
  }

  private async recordLoginActivity(
    userId: string,
    success: boolean,
    ipAddress?: string | null,
  ): Promise<void> {
    await this.prisma.loginActivity.create({
      data: {
        userId,
        success,
        ipAddress: this.normalizeIp(ipAddress),
      },
    });
  }

  private normalizeIp(ipAddress?: string | null): string | null {
    const trimmed = ipAddress?.trim();
    if (!trimmed) {
      return null;
    }
    return trimmed.length > 128 ? trimmed.slice(0, 128) : trimmed;
  }

  toAuthUserDto(user: AuthUserRow): AuthUserDto {
    const roleCode: RoleCode | null = isRoleCode(user.role) ? user.role : null;
    const status: UserStatus = isUserStatus(user.status)
      ? user.status
      : 'active';
    return {
      id: user.id,
      email: user.email,
      name: user.displayName,
      displayName: user.displayName,
      phone: user.phone,
      department: user.department,
      roleCode,
      status,
      permissions: getPermissionsForRole(roleCode) as PermissionCode[],
      isPlatformAdmin: user.isPlatformAdmin,
    };
  }
}
