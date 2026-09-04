import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';

export type InviteMailPayload = {
  to: string;
  displayName: string;
  activationUrl: string;
  expiresAt: Date;
};

export type PasswordResetMailPayload = {
  to: string;
  displayName: string;
  resetUrl: string;
  expiresAt: Date;
};

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  isConfigured(): boolean {
    return !!process.env.SMTP_HOST?.trim();
  }

  absoluteUrl(url: string): string {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    const origin = process.env.WEB_ORIGIN?.trim().replace(/\/$/, '');
    if (!origin) return url;
    return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  absoluteActivationUrl(activationUrl: string): string {
    return this.absoluteUrl(activationUrl);
  }

  async sendInviteEmail(payload: InviteMailPayload): Promise<boolean> {
    return this.sendMail({
      to: payload.to,
      subject: 'Activate your OpsFlow account',
      text: [
        `Hello ${payload.displayName},`,
        '',
        'You have been invited to OpsFlow. Activate your account by opening this link:',
        this.absoluteUrl(payload.activationUrl),
        '',
        `This link expires on ${payload.expiresAt.toUTCString()}.`,
        '',
        'If you did not expect this invitation, you can ignore this email.',
      ].join('\n'),
      html: `<p>Hello ${escapeHtml(payload.displayName)},</p>
<p>You have been invited to OpsFlow. Activate your account:</p>
<p><a href="${escapeAttr(this.absoluteUrl(payload.activationUrl))}">${escapeHtml(this.absoluteUrl(payload.activationUrl))}</a></p>
<p>This link expires on ${escapeHtml(payload.expiresAt.toUTCString())}.</p>
<p>If you did not expect this invitation, you can ignore this email.</p>`,
      skipLog: `SMTP not configured; skipped invite email to ${payload.to}`,
      failLog: `Failed to send invite email to ${payload.to}`,
    });
  }

  async sendPasswordResetEmail(
    payload: PasswordResetMailPayload,
  ): Promise<boolean> {
    return this.sendMail({
      to: payload.to,
      subject: 'Reset your OpsFlow password',
      text: [
        `Hello ${payload.displayName},`,
        '',
        'We received a request to reset your OpsFlow password. Open this link:',
        this.absoluteUrl(payload.resetUrl),
        '',
        `This link expires on ${payload.expiresAt.toUTCString()}.`,
        '',
        'If you did not request a password reset, you can ignore this email.',
      ].join('\n'),
      html: `<p>Hello ${escapeHtml(payload.displayName)},</p>
<p>We received a request to reset your OpsFlow password:</p>
<p><a href="${escapeAttr(this.absoluteUrl(payload.resetUrl))}">${escapeHtml(this.absoluteUrl(payload.resetUrl))}</a></p>
<p>This link expires on ${escapeHtml(payload.expiresAt.toUTCString())}.</p>
<p>If you did not request a password reset, you can ignore this email.</p>`,
      skipLog: `SMTP not configured; skipped password-reset email to ${payload.to}`,
      failLog: `Failed to send password-reset email to ${payload.to}`,
    });
  }

  private async sendMail(opts: {
    to: string;
    subject: string;
    text: string;
    html: string;
    skipLog: string;
    failLog: string;
  }): Promise<boolean> {
    if (!this.isConfigured()) {
      this.logger.log(opts.skipLog);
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

    try {
      const transport = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: user ? { user, pass: pass ?? '' } : undefined,
      });
      await transport.sendMail({
        from,
        to: opts.to,
        subject: opts.subject,
        text: opts.text,
        html: opts.html,
      });
      return true;
    } catch (err) {
      this.logger.error(
        opts.failLog,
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
