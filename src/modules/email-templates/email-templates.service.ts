import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  CreateEmailTemplateDto,
  ListEmailTemplatesDto,
  PreviewEmailTemplateDto,
  UpdateEmailTemplateDto,
} from './dto';
import { DEFAULT_EMAIL_TEMPLATES } from './email-templates.seed';

@Injectable()
export class EmailTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateEmailTemplateDto) {
    const existing = await this.prisma.emailTemplate.findUnique({
      where: { slug: dto.slug },
    });
    if (existing) {
      throw new ConflictException(`Email template slug "${dto.slug}" already exists`);
    }

    return this.prisma.emailTemplate.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        subject: dto.subject,
        bodyHtml: dto.bodyHtml,
        bodyText: dto.bodyText,
        variables: (dto.variables ?? []) as Prisma.InputJsonValue,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async findAll(query: ListEmailTemplatesDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.EmailTemplateWhereInput = {
      ...(query.isActive !== undefined && { isActive: query.isActive }),
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
          { subject: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const sortBy =
      query.sortBy &&
      ['createdAt', 'updatedAt', 'name', 'slug'].includes(query.sortBy)
        ? query.sortBy
        : 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    const [data, total] = await Promise.all([
      this.prisma.emailTemplate.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.emailTemplate.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async findActive() {
    return this.prisma.emailTemplate.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const template = await this.prisma.emailTemplate.findUnique({
      where: { id },
    });
    if (!template) throw new NotFoundException('Email template not found');
    return template;
  }

  async findBySlug(slug: string) {
    const template = await this.prisma.emailTemplate.findUnique({
      where: { slug },
    });
    if (!template) {
      throw new NotFoundException(`Email template "${slug}" not found`);
    }
    return template;
  }

  async update(id: string, dto: UpdateEmailTemplateDto) {
    await this.findOne(id);

    if (dto.slug) {
      const conflict = await this.prisma.emailTemplate.findFirst({
        where: { slug: dto.slug, NOT: { id } },
      });
      if (conflict) {
        throw new ConflictException(`Email template slug "${dto.slug}" already exists`);
      }
    }

    return this.prisma.emailTemplate.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.slug !== undefined && { slug: dto.slug }),
        ...(dto.subject !== undefined && { subject: dto.subject }),
        ...(dto.bodyHtml !== undefined && { bodyHtml: dto.bodyHtml }),
        ...(dto.bodyText !== undefined && { bodyText: dto.bodyText }),
        ...(dto.variables !== undefined && {
          variables: dto.variables as Prisma.InputJsonValue,
        }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.emailTemplate.delete({ where: { id } });
    return { message: 'Email template deleted successfully', id };
  }

  async preview(dto: PreviewEmailTemplateDto) {
    if (!dto.id && !dto.slug) {
      throw new BadRequestException('Provide either id or slug to preview');
    }

    const template = dto.id
      ? await this.findOne(dto.id)
      : await this.findBySlug(dto.slug!);

    return {
      id: template.id,
      slug: template.slug,
      subject: this.substitute(template.subject, dto.variables),
      bodyHtml: this.substitute(template.bodyHtml, dto.variables),
      bodyText: template.bodyText
        ? this.substitute(template.bodyText, dto.variables)
        : null,
      variablesUsed: dto.variables,
    };
  }

  /**
   * Upserts DEFAULT_EMAIL_TEMPLATES by slug. Safe to call from seed scripts.
   */
  async seedDefaults() {
    const results = [];
    for (const seed of DEFAULT_EMAIL_TEMPLATES) {
      const template = await this.prisma.emailTemplate.upsert({
        where: { slug: seed.slug },
        create: {
          name: seed.name,
          slug: seed.slug,
          subject: seed.subject,
          bodyHtml: seed.bodyHtml,
          bodyText: seed.bodyText,
          variables: seed.variables as Prisma.InputJsonValue,
          isActive: seed.isActive,
        },
        update: {
          name: seed.name,
          subject: seed.subject,
          bodyHtml: seed.bodyHtml,
          bodyText: seed.bodyText,
          variables: seed.variables as Prisma.InputJsonValue,
          isActive: seed.isActive,
        },
      });
      results.push(template);
    }
    return results;
  }

  substitute(
    template: string,
    variables: Record<string, string | number | boolean>,
  ): string {
    return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_match, key: string) => {
      const value = variables[key];
      return value === undefined || value === null ? `{{${key}}}` : String(value);
    });
  }
}
