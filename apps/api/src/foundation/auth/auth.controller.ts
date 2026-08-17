import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Body,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { CurrentUser, type RequestUser } from './current-user.decorator';
import { Public } from './public.decorator';

function clientIpAddress(req: Request): string | null {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const fromHeader = raw?.split(',')[0]?.trim();
  return fromHeader || req.ip || req.socket?.remoteAddress || null;
}

@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: { email?: string; password?: string },
    @Req() req: Request,
  ) {
    const email = body.email?.trim();
    const password = body.password;
    if (!email || !password) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'email and password are required',
        },
      });
    }
    const data = await this.authService.login(
      email,
      password,
      clientIpAddress(req),
    );
    return { data };
  }

  @Get('me')
  async me(@CurrentUser() user: RequestUser) {
    const data = await this.authService.me(user.userId);
    return { data };
  }
}
