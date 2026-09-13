import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { isRoleCode } from '@opsflow/shared';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import type { RequestUser } from './current-user.decorator';
import type { JwtAccessPayload } from './jwt.config';
import { resolveJwtSecret } from './jwt.config';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: resolveJwtSecret(),
    });
  }

  async validate(payload: JwtAccessPayload): Promise<RequestUser> {
    if (!payload?.sub || !payload.email) {
      throw new UnauthorizedException({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or missing authentication token',
        },
      });
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user) {
      throw new UnauthorizedException({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or missing authentication token',
        },
      });
    }
    if (user.status === 'inactive' || user.status === 'invited') {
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

    return {
      userId: user.id,
      email: user.email,
      roleCode: isRoleCode(user.role) ? user.role : null,
      clientId: user.clientId,
      isPlatformAdmin: user.isPlatformAdmin,
    };
  }
}
