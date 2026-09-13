import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Body,
  Query,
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

  @Public()
  @Post('client/register')
  @HttpCode(HttpStatus.CREATED)
  async registerClient(
    @Body()
    body: {
      email?: string;
      password?: string;
      displayName?: string;
      phone?: string | null;
      companyName?: string | null;
      type?: 'individual' | 'organization';
    },
  ) {
    const data = await this.authService.registerClient({
      email: body.email ?? '',
      password: body.password ?? '',
      displayName: body.displayName ?? '',
      phone: body.phone,
      companyName: body.companyName,
      type: body.type,
    });
    return { data };
  }

  @Public()
  @Get('activate')
  async previewActivate(@Query('token') token?: string) {
    const data = await this.authService.previewActivate(token ?? '');
    return { data };
  }

  @Public()
  @Post('activate')
  @HttpCode(HttpStatus.OK)
  async activate(@Body() body: { token?: string; password?: string }) {
    const token = body.token?.trim();
    if (!token) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'token is required',
        },
      });
    }
    const data = await this.authService.activate(token, body.password);
    return { data };
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() body: { email?: string }) {
    const data = await this.authService.requestPasswordReset(body.email ?? '');
    return { data };
  }

  @Public()
  @Get('reset-password')
  async previewResetPassword(@Query('token') token?: string) {
    const data = await this.authService.previewPasswordReset(token ?? '');
    return { data };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() body: { token?: string; password?: string }) {
    const token = body.token?.trim();
    const password = body.password;
    if (!token || !password) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'token and password are required',
        },
      });
    }
    const data = await this.authService.resetPassword(token, password);
    return { data };
  }

  @Get('me')
  async me(@CurrentUser() user: RequestUser) {
    const data = await this.authService.me(user.userId);
    return { data };
  }
}
