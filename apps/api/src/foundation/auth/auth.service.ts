import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getPermissionsForRole } from '@opsflow/config';
import type {
  AuthUserDto,
  LoginResponseData,
  PermissionCode,
  RoleCode,
  UserStatus,
} from '@opsflow/shared';
import { isRoleCode, isUserStatus } from '@opsflow/shared';
import * as argon2 from 'argon2';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { JwtAccessPayload } from './jwt.config';
import { expiresInToSeconds, resolveJwtExpiresIn } from './jwt.config';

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

  async login(email: string, password: string): Promise<LoginResponseData> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    const valid =
      !!user && (await argon2.verify(user.passwordHash, password));

    if (!valid || !user) {
      throw new UnauthorizedException({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        },
      });
    }

    if (user.status === 'inactive') {
      throw new UnauthorizedException({
        error: {
          code: 'USER_INACTIVE',
          message: 'User account is inactive',
        },
      });
    }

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
    if (user.status === 'inactive') {
      throw new UnauthorizedException({
        error: {
          code: 'USER_INACTIVE',
          message: 'User account is inactive',
        },
      });
    }
    return this.toAuthUserDto(user);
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
