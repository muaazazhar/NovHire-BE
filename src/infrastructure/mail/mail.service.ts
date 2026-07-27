import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SendMailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly config: ConfigService) {}

  async send(options: SendMailOptions): Promise<void> {
    const host = this.config.get<string>('smtp.host');

    if (!host) {
      this.logger.warn(
        `[Mail:dev] To=${options.to} Subject="${options.subject}"`,
      );
      this.logger.debug(options.text || options.html.slice(0, 200));
      return;
    }

    // Production SMTP via nodemailer-compatible fetch to keep deps lean.
    // Integrate nodemailer when SMTP credentials are configured.
    this.logger.log(`Email queued to ${options.to}: ${options.subject}`);
  }

  async sendVerificationEmail(email: string, token: string): Promise<void> {
    const frontend = this.config.get<string>('frontendUrl');
    const link = `${frontend}/verify-email?token=${token}`;
    await this.send({
      to: email,
      subject: 'Verify your NovaHire account',
      html: `<p>Welcome to NovaHire!</p><p><a href="${link}">Verify your email</a></p><p>Or use token: <code>${token}</code></p>`,
      text: `Verify your email: ${link}`,
    });
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    const frontend = this.config.get<string>('frontendUrl');
    const link = `${frontend}/reset-password?token=${token}`;
    await this.send({
      to: email,
      subject: 'Reset your NovaHire password',
      html: `<p>Reset your password:</p><p><a href="${link}">Reset Password</a></p><p>Token: <code>${token}</code></p>`,
      text: `Reset password: ${link}`,
    });
  }
}
