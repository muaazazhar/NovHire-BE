import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import {
  passwordResetEmailTemplate,
  verificationEmailTemplate,
  welcomeEmailTemplate,
} from './email-templates';

export interface SendMailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly resend: Resend | null;
  private readonly from: string;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('resend.apiKey');
    this.from =
      this.config.get<string>('resend.from') ||
      'NovaHire <onboarding@resend.dev>';
    this.resend = apiKey ? new Resend(apiKey) : null;

    if (!apiKey) {
      this.logger.warn(
        'RESEND_API_KEY is not set — emails will be logged only',
      );
    }
  }

  async send(options: SendMailOptions): Promise<void> {
    if (!this.resend) {
      this.logger.warn(
        `[Mail:dev] To=${options.to} Subject="${options.subject}"`,
      );
      this.logger.debug(options.text || options.html.slice(0, 240));
      return;
    }

    const { data, error } = await this.resend.emails.send({
      from: this.from,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });

    if (error) {
      this.logger.error(`Resend failed for ${options.to}: ${error.message}`);
      throw new Error(`Failed to send email: ${error.message}`);
    }

    this.logger.log(
      `Email sent to ${options.to}: ${options.subject} (${data?.id ?? 'ok'})`,
    );
  }

  async sendVerificationEmail(
    email: string,
    token: string,
    firstName?: string,
  ): Promise<void> {
    const frontend = this.config.get<string>('frontendUrl');
    const verifyUrl = `${frontend}/verify-email?token=${encodeURIComponent(token)}`;
    const template = verificationEmailTemplate({
      firstName: firstName || 'there',
      verifyUrl,
    });
    await this.send({ to: email, ...template });
  }

  async sendPasswordResetEmail(
    email: string,
    token: string,
    firstName?: string,
  ): Promise<void> {
    const frontend = this.config.get<string>('frontendUrl');
    const resetUrl = `${frontend}/reset-password?token=${encodeURIComponent(token)}`;
    const template = passwordResetEmailTemplate({
      firstName: firstName || 'there',
      resetUrl,
    });
    await this.send({ to: email, ...template });
  }

  async sendWelcomeEmail(email: string, firstName?: string): Promise<void> {
    const frontend = this.config.get<string>('frontendUrl');
    const template = welcomeEmailTemplate({
      firstName: firstName || 'there',
      dashboardUrl: `${frontend}/login`,
    });
    await this.send({ to: email, ...template });
  }
}
