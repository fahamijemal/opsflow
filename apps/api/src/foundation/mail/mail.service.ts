import { Injectable, Logger } from '@nestjs/common';

export type InviteMailPayload = {
  to: string;
  displayName: string;
  activationUrl: string;
  expiresAt: Date;
};

/** access-008 stub: always skips send. access-009 replaces with SMTP. */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  isConfigured(): boolean {
    return false;
  }

  absoluteActivationUrl(activationUrl: string): string {
    if (activationUrl.startsWith('http://') || activationUrl.startsWith('https://')) {
      return activationUrl;
    }
    const origin = process.env.WEB_ORIGIN?.trim().replace(/\/$/, '');
    if (!origin) return activationUrl;
    return `${origin}${activationUrl.startsWith('/') ? '' : '/'}${activationUrl}`;
  }

  async sendInviteEmail(payload: InviteMailPayload): Promise<boolean> {
    this.logger.log(
      `Invite email delivery not configured; skipped send to ${payload.to}`,
    );
    return false;
  }
}
