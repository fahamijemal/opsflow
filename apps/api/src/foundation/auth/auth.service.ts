import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getPermissionsForRole } from '@opsflow/config';
import type {
  ActivatePreviewDto,
  AuthUserDto,
  ClientRegisterRequest,
  ClientRegisterResponse,
  ForgotPasswordResponse,
  LoginActivityDto,
  LoginResponseData,
  PermissionCode,
  ResetPasswordPreviewDto,
  RoleCode,
  UserStatus,
} from '@opsflow/shared';
import { isRoleCode, isUserStatus } from '@opsflow/shared';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { MailService } from '../mail/mail.service';
import type { JwtAccessPayload } from './jwt.config';
import { expiresInToSeconds, resolveJwtExpiresIn } from './jwt.config';

const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
const CLIENT_ACTIVATE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function tokenLookupKey(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

function buildResetUrl(rawToken: string): string {
  const path = `/login/reset?token=${encodeURIComponent(rawToken)}`;
  const origin = process.env.WEB_ORIGIN?.trim().replace(/\/$/, '');
  return origin ? `${origin}${path}` : path;
}

function buildActivationUrl(rawToken: string): string {
  const path = `/activate?token=${encodeURIComponent(rawToken)}`;
  const origin = process.env.WEB_ORIGIN?.trim().replace(/\/$/, '');
  return origin ? `${origin}${path}` : path;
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
  clientId: string | null;
  status: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
    private readonly mailService: MailService,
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

  async activate(
    token: string,
    password?: string,
  ): Promise<LoginResponseData> {
    const invite = await this.findOpenInvite(token);
    const existing = invite.user;

    let passwordHash = existing.passwordHash;
    if (password !== undefined && password !== '') {
      if (password.length < 8) {
        throw new BadRequestException({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'password must be at least 8 characters',
          },
        });
      }
      passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    } else if (existing.role !== 'client') {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'password must be at least 8 characters',
        },
      });
    }

    const user = await this.prisma.$transaction(async (tx) => {
      await tx.userInvite.update({
        where: { id: invite.id },
        data: { usedAt: new Date() },
      });
      const updated = await tx.user.update({
        where: { id: invite.userId },
        data: { passwordHash, status: 'active' },
      });
      if (updated.clientId) {
        await tx.client.update({
          where: { id: updated.clientId },
          data: { status: 'Active' },
        });
      }
      return updated;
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

  async registerClient(
    body: ClientRegisterRequest,
  ): Promise<ClientRegisterResponse> {
    const email = body.email?.trim().toLowerCase();
    const displayName = body.displayName?.trim();
    const password = body.password;
    const phone = body.phone?.trim() || null;
    const companyName = body.companyName?.trim() || null;
    const type =
      body.type === 'organization' ? 'organization' : 'individual';

    if (!email || !displayName || !password) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'email, password, and displayName are required',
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

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });
    if (existingUser) {
      throw new ConflictException({
        error: {
          code: 'EMAIL_TAKEN',
          message: 'A user with this email already exists',
        },
      });
    }

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const clientName =
      type === 'organization'
        ? companyName || displayName
        : displayName;

    try {
      const { user, client, rawToken, expiresAt } =
        await this.prisma.$transaction(async (tx) => {
          let client = await tx.client.findUnique({ where: { email } });
          if (client) {
            const linked = await tx.user.findUnique({
              where: { clientId: client.id },
            });
            if (linked) {
              throw new ConflictException({
                error: {
                  code: 'EMAIL_TAKEN',
                  message: 'A user with this email already exists',
                },
              });
            }
          } else {
            client = await tx.client.create({
              data: {
                name: clientName,
                type,
                email,
                phone,
                status: 'Lead',
                companyName,
              },
            });
          }

          const user = await tx.user.create({
            data: {
              email,
              displayName,
              passwordHash,
              phone,
              role: 'client',
              clientId: client.id,
              status: 'invited',
              isPlatformAdmin: false,
            },
          });

          const rawToken = randomBytes(32).toString('base64url');
          const expiresAt = new Date(Date.now() + CLIENT_ACTIVATE_TTL_MS);
          const tokenHash = await argon2.hash(rawToken, {
            type: argon2.argon2id,
          });
          await tx.userInvite.create({
            data: {
              userId: user.id,
              createdByUserId: user.id,
              tokenLookup: tokenLookupKey(rawToken),
              tokenHash,
              expiresAt,
            },
          });

          return { user, client, rawToken, expiresAt };
        });

      const activateUrl = buildActivationUrl(rawToken);
      const emailSent = await this.mailService.sendInviteEmail({
        to: user.email,
        displayName: user.displayName,
        activationUrl: activateUrl,
        expiresAt,
      });

      await this.auditService.record({
        actorUserId: user.id,
        action: 'user.client_registered',
        resourceType: 'user',
        resourceId: user.id,
        metadata: {
          email: user.email,
          clientId: client.id,
          emailSent,
        },
      });

      const response: ClientRegisterResponse = {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        clientId: client.id,
        emailSent,
      };
      if (!emailSent) {
        response.activateUrl = activateUrl;
      }
      return response;
    } catch (err) {
      if (err instanceof ConflictException) {
        throw err;
      }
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

  async requestPasswordReset(email: string): Promise<ForgotPasswordResponse> {
    const normalized = email?.trim().toLowerCase();
    if (!normalized) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'email is required',
        },
      });
    }

    const user = await this.prisma.user.findUnique({
      where: { email: normalized },
    });

    if (!user || user.status !== 'active') {
      return { ok: true, emailSent: false };
    }

    await this.prisma.passwordReset.deleteMany({
      where: { userId: user.id, usedAt: null },
    });

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = await argon2.hash(rawToken, { type: argon2.argon2id });
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

    await this.prisma.passwordReset.create({
      data: {
        userId: user.id,
        tokenLookup: tokenLookupKey(rawToken),
        tokenHash,
        expiresAt,
      },
    });

    const resetUrl = buildResetUrl(rawToken);
    const emailSent = await this.mailService.sendPasswordResetEmail({
      to: user.email,
      displayName: user.displayName,
      resetUrl,
      expiresAt,
    });

    await this.auditService.record({
      actorUserId: user.id,
      action: 'user.password_reset_requested',
      resourceType: 'user',
      resourceId: user.id,
      metadata: { email: user.email, emailSent },
    });

    if (emailSent) {
      return { ok: true, emailSent: true };
    }
    return { ok: true, emailSent: false, resetUrl };
  }

  async previewPasswordReset(token: string): Promise<ResetPasswordPreviewDto> {
    const reset = await this.findOpenPasswordReset(token);
    return {
      email: reset.user.email,
      expiresAt: reset.expiresAt.toISOString(),
    };
  }

  async resetPassword(
    token: string,
    password: string,
  ): Promise<LoginResponseData> {
    if (!password || password.length < 8) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'password must be at least 8 characters',
        },
      });
    }

    const reset = await this.findOpenPasswordReset(token);
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

    const user = await this.prisma.$transaction(async (tx) => {
      await tx.passwordReset.update({
        where: { id: reset.id },
        data: { usedAt: new Date() },
      });
      await tx.passwordReset.deleteMany({
        where: {
          userId: reset.userId,
          usedAt: null,
          id: { not: reset.id },
        },
      });
      return tx.user.update({
        where: { id: reset.userId },
        data: { passwordHash },
      });
    });

    await this.auditService.record({
      actorUserId: user.id,
      action: 'user.password_reset',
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
      clientId: authUser.clientId,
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

  private async findOpenPasswordReset(rawToken: string) {
    const trimmed = rawToken?.trim();
    if (!trimmed) {
      throw new BadRequestException({
        error: {
          code: 'RESET_INVALID',
          message: 'Reset token is invalid or expired',
        },
      });
    }

    const reset = await this.prisma.passwordReset.findUnique({
      where: { tokenLookup: tokenLookupKey(trimmed) },
      include: { user: true },
    });

    if (
      !reset ||
      reset.usedAt ||
      reset.expiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException({
        error: {
          code: 'RESET_INVALID',
          message: 'Reset token is invalid or expired',
        },
      });
    }

    const matches = await argon2.verify(reset.tokenHash, trimmed);
    if (!matches || reset.user.status !== 'active') {
      throw new BadRequestException({
        error: {
          code: 'RESET_INVALID',
          message: 'Reset token is invalid or expired',
        },
      });
    }

    return reset;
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
      clientId: user.clientId ?? null,
      status,
      permissions: getPermissionsForRole(roleCode) as PermissionCode[],
      isPlatformAdmin: user.isPlatformAdmin,
    };
  }
}
