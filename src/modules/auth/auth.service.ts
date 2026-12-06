import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { MailService } from '../../infrastructure/mail/mail.service';
import { EmailTokenType, RoleSlug } from '../../common/enums';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResendVerificationDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './dto/auth.dto';
import { JwtPayload } from '../../common/interfaces';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (existing) throw new ConflictException('Email already registered');

    const roleSlug = dto.role || RoleSlug.CANDIDATE;
    const role = await this.prisma.role.findUnique({ where: { slug: roleSlug } });
    if (!role) throw new BadRequestException(`Role ${roleSlug} not found`);

    if (roleSlug === RoleSlug.RECRUITER && !dto.companyName) {
      throw new BadRequestException('companyName is required for recruiter registration');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: dto.email.toLowerCase(),
          passwordHash,
          firstName: dto.firstName,
          lastName: dto.lastName,
          phone: dto.phone,
          roleId: role.id,
          status: 'PENDING_VERIFICATION',
        },
      });

      await tx.userSetting.create({ data: { userId: created.id } });

      if (roleSlug === RoleSlug.CANDIDATE) {
        await tx.candidate.create({ data: { userId: created.id } });
      }

      if (roleSlug === RoleSlug.RECRUITER && dto.companyName) {
        const slug = this.slugify(dto.companyName);
        const company = await tx.company.create({
          data: {
            name: dto.companyName,
            slug: `${slug}-${Date.now().toString(36)}`,
          },
        });
        await tx.recruiter.create({
          data: {
            userId: created.id,
            companyId: company.id,
            isPrimary: true,
          },
        });
      }

      return created;
    });

    const verifyToken = await this.createEmailToken(
      user.id,
      EmailTokenType.EMAIL_VERIFICATION,
      24,
    );
    await this.mail.sendVerificationEmail(
      user.email,
      verifyToken,
      user.firstName,
    );

    return {
      requiresVerification: true,
      email: user.email,
      message:
        'Account created. Check your email to verify before signing in.',
      user: this.sanitizeUser(user, role.slug),
    };
  }

  async login(dto: LoginDto, meta?: { userAgent?: string; ip?: string }) {
    const user = await this.prisma.user.findFirst({
      where: { email: dto.email.toLowerCase(), deletedAt: null },
      include: { role: true },
    });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    if (user.status === 'SUSPENDED') {
      throw new UnauthorizedException('Account suspended');
    }

    if (!user.emailVerified) {
      throw new ForbiddenException({
        message: 'Please verify your email before signing in',
        error: 'EMAIL_NOT_VERIFIED',
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email,
      });
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await this.prisma.activityLog.create({
      data: {
        userId: user.id,
        action: 'LOGIN',
        module: 'auth',
        ipAddress: meta?.ip,
        userAgent: meta?.userAgent,
      },
    });

    const tokens = await this.issueTokens(
      user.id,
      user.email,
      user.role.slug,
      meta,
    );

    return {
      user: this.sanitizeUser(user, user.role.slug),
      ...tokens,
    };
  }

  async refresh(dto: RefreshTokenDto) {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { token: dto.refreshToken },
      include: { user: { include: { role: true } } },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (!stored.user.emailVerified) {
      throw new ForbiddenException({
        message: 'Please verify your email before signing in',
        error: 'EMAIL_NOT_VERIFIED',
        code: 'EMAIL_NOT_VERIFIED',
        email: stored.user.email,
      });
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(
      stored.user.id,
      stored.user.email,
      stored.user.role.slug,
    );
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      await this.prisma.refreshToken.updateMany({
        where: { token: refreshToken, userId },
        data: { revokedAt: new Date() },
      });
    } else {
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await this.prisma.activityLog.create({
      data: { userId, action: 'LOGOUT', module: 'auth' },
    });

    return { message: 'Logged out successfully' };
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const token = await this.consumeEmailToken(
      dto.token,
      EmailTokenType.EMAIL_VERIFICATION,
    );

    const user = await this.prisma.user.update({
      where: { id: token.userId },
      data: {
        emailVerified: true,
        emailVerifiedAt: new Date(),
        status: 'ACTIVE',
      },
    });

    try {
      await this.mail.sendWelcomeEmail(user.email, user.firstName);
    } catch {
      // Verification succeeded even if welcome email fails
    }

    return { message: 'Email verified successfully' };
  }

  async resendVerification(dto: ResendVerificationDto) {
    const user = await this.prisma.user.findFirst({
      where: { email: dto.email.toLowerCase(), deletedAt: null },
    });

    // Always return success to prevent email enumeration
    if (user && !user.emailVerified) {
      await this.prisma.emailToken.updateMany({
        where: {
          userId: user.id,
          type: EmailTokenType.EMAIL_VERIFICATION,
          usedAt: null,
        },
        data: { usedAt: new Date() },
      });

      const verifyToken = await this.createEmailToken(
        user.id,
        EmailTokenType.EMAIL_VERIFICATION,
        24,
      );
      await this.mail.sendVerificationEmail(
        user.email,
        verifyToken,
        user.firstName,
      );
    }

    return {
      message:
        'If an unverified account exists for this email, a new verification link has been sent',
    };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    // Always return success to prevent email enumeration. Demo logins are shared, so never reset them.
    if (user && !user.isDemo) {
      const resetToken = await this.createEmailToken(
        user.id,
        EmailTokenType.PASSWORD_RESET,
        1,
      );
      await this.mail.sendPasswordResetEmail(
        user.email,
        resetToken,
        user.firstName,
      );
    }

    return { message: 'If the email exists, a reset link has been sent' };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const token = await this.consumeEmailToken(
      dto.token,
      EmailTokenType.PASSWORD_RESET,
    );
    const passwordHash = await bcrypt.hash(dto.password, 12);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: token.userId },
        data: { passwordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: token.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { message: 'Password reset successfully' };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const valid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!valid) throw new BadRequestException('Current password is incorrect');

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return { message: 'Password changed successfully' };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      include: {
        role: {
          include: {
            permissions: { include: { permission: true } },
          },
        },
        candidate: true,
        recruiter: { include: { company: true } },
        settings: true,
      },
    });
    if (!user) throw new UnauthorizedException();

    const { passwordHash: _, ...rest } = user;
    return {
      ...rest,
      permissions: user.role.permissions.map((rp) => rp.permission.slug),
    };
  }

  private async issueTokens(
    userId: string,
    email: string,
    role: string,
    meta?: { userAgent?: string; ip?: string },
  ) {
    const userWithPerms = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: {
        role: {
          include: { permissions: { include: { permission: true } } },
        },
      },
    });

    const permissions = userWithPerms.role.permissions.map(
      (rp) => rp.permission.slug,
    );

    const payload: JwtPayload = {
      sub: userId,
      email,
      role,
      permissions,
    };

    const accessToken = await this.jwt.signAsync({ ...payload }, {
      secret: this.config.getOrThrow<string>('jwt.secret'),
      expiresIn: (this.config.get<string>('jwt.expiresIn') || '15m') as `${number}m`,
    });

    const refreshToken = randomBytes(64).toString('hex');
    const refreshDays = this.parseExpiryDays(
      this.config.get<string>('jwt.refreshExpiresIn') || '7d',
    );

    await this.prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId,
        expiresAt: new Date(Date.now() + refreshDays * 24 * 60 * 60 * 1000),
        userAgent: meta?.userAgent,
        ipAddress: meta?.ip,
      },
    });

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.config.get<string>('jwt.expiresIn') || '15m',
    };
  }

  private async createEmailToken(
    userId: string,
    type: EmailTokenType,
    expiresInHours: number,
  ) {
    const token = randomBytes(32).toString('hex');
    await this.prisma.emailToken.create({
      data: {
        token,
        type,
        userId,
        expiresAt: new Date(Date.now() + expiresInHours * 60 * 60 * 1000),
      },
    });
    return token;
  }

  private async consumeEmailToken(token: string, type: EmailTokenType) {
    const record = await this.prisma.emailToken.findFirst({
      where: { token, type, usedAt: null },
    });
    if (!record || record.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired token');
    }
    await this.prisma.emailToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
    return record;
  }

  private sanitizeUser(
    user: { id: string; email: string; firstName: string; lastName: string; status: string },
    role: string,
  ) {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      status: user.status,
      role,
    };
  }

  private slugify(text: string) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  private parseExpiryDays(value: string): number {
    const match = value.match(/^(\d+)([dhms])$/);
    if (!match) return 7;
    const n = parseInt(match[1], 10);
    switch (match[2]) {
      case 'd':
        return n;
      case 'h':
        return n / 24;
      default:
        return 7;
    }
  }
}
