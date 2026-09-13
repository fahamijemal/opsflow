import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { RoleCode } from '@opsflow/shared';

export type RequestUser = {
  userId: string;
  email: string;
  roleCode: RoleCode | null;
  clientId: string | null;
  isPlatformAdmin: boolean;
};

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestUser => {
    const request = ctx.switchToHttp().getRequest<{ user: RequestUser }>();
    return request.user;
  },
);
