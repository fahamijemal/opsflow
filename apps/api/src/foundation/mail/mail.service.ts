import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';

export type InviteMailPayload = {
  to: string;
  displayName: string;
  activationUrl: string;
  expiresAt: Date;
};

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  isConfigured(): boolean {
    return !!process.env.SMTP_HOST?.trim();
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
    if (!this.isConfigured()) {
      this.logger.log(
        `SMTP not configured; skipped invite email to ${payload.to}`,
      );
      return false;
    }

    const host = process.env.SMTP_HOST!.trim();
    const port = Number(process.env.SMTP_PORT || 587);
    const secure =
      process.env.SMTP_SECURE === 'true' ||
      process.env.SMTP_SECURE === '1' ||
      port === 465;
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS;
    const from =
      process.env.SMTP_FROM?.trim() || 'OpsFlow <noreply@opsflow.local>';
    const link = this.absoluteActivationUrl(payload.activationUrl);
    const expires = payload.expiresAt.toUTCString();

    const text = [
      `Hello ${payload.displayName},`,
      '',
      'You have been invited to OpsFlow. Activate your account by opening this link:',
      link,
      '',
      `This link expires on ${expires}.`,
      '',
      'If you did not expect this invitation, you can ignore this email.',
    ].join('\n');

    const html = `<p>Hello ${escapeHtml(payload.displayName)},</p>
<p>You have been invited to OpsFlow. Activate your account:</p>
<p><a href="${escapeAttr(link)}">${escapeHtml(link)}</a></p>
<p>This link expires on ${escapeHtml(expires)}.</p>
<p>If you did not expect this invitation, you can ignore this email.</p>`;

    try {
      const transport = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: user ? { user, pass: pass ?? '' } : undefined,
      });
      await transport.sendMail({
        from,
        to: payload.to,
        subject: 'Activate your OpsFlow account',
        text,
        html,
      });
      return true;
    } catch (err) {
      this.logger.error(
        `Failed to send invite email to ${payload.to}`,
        err instanceof Error ? err.stack : String(err),
      );
      return false;
    }
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/'/g, '&#39;');
}
