import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthenticatedUser } from '../../common/interfaces';
import { RoleSlug } from '../../common/enums';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import {
  CreateCompanyDto,
  ListCompaniesDto,
  UpdateCompanyDto,
} from './dto/companies.dto';

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCompanyDto) {
    const slug = await this.ensureUniqueSlug(dto.slug || this.slugify(dto.name));

    return this.prisma.company.create({
      data: {
        name: dto.name,
        slug,
        description: dto.description,
        website: dto.website,
        logoUrl: dto.logoUrl,
        industry: dto.industry,
        size: dto.size,
        foundedYear: dto.foundedYear,
        location: dto.location,
        city: dto.city,
        country: dto.country,
        linkedinUrl: dto.linkedinUrl,
        isVerified: dto.isVerified ?? false,
      },
    });
  }

  async findAll(query: ListCompaniesDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.CompanyWhereInput = {
      deletedAt: null,
      ...(query.industry && {
        industry: { contains: query.industry, mode: 'insensitive' },
      }),
      ...(query.city && { city: { contains: query.city, mode: 'insensitive' } }),
      ...(query.country && {
        country: { contains: query.country, mode: 'insensitive' },
      }),
      ...(query.isVerified !== undefined && { isVerified: query.isVerified }),
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
          { industry: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const sortBy = this.resolveSortBy(query.sortBy);
    const sortOrder = query.sortOrder ?? 'desc';

    const [data, total] = await Promise.all([
      this.prisma.company.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          _count: { select: { jobs: true, recruiters: true } },
        },
      }),
      this.prisma.company.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async findOne(id: string) {
    const company = await this.prisma.company.findFirst({
      where: { id, deletedAt: null },
      include: {
        _count: { select: { jobs: true, recruiters: true } },
      },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  async findBySlug(slug: string) {
    const company = await this.prisma.company.findFirst({
      where: { slug, deletedAt: null },
      include: {
        _count: { select: { jobs: true, recruiters: true } },
        jobs: {
          where: { deletedAt: null, status: 'PUBLISHED' },
          take: 10,
          orderBy: { publishedAt: 'desc' },
          select: {
            id: true,
            title: true,
            slug: true,
            employmentType: true,
            experienceLevel: true,
            location: true,
            isRemote: true,
            publishedAt: true,
          },
        },
      },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  async update(id: string, dto: UpdateCompanyDto, actor: AuthenticatedUser) {
    await this.ensureExists(id);

    // Recruiters may only edit their own company, and cannot self-verify it.
    if (actor.role !== RoleSlug.ADMIN) {
      const recruiter = await this.prisma.recruiter.findFirst({
        where: { userId: actor.id, deletedAt: null },
        select: { companyId: true },
      });
      if (!recruiter || recruiter.companyId !== id) {
        throw new ForbiddenException('You can only edit your own company');
      }
      if (dto.isVerified !== undefined) {
        throw new ForbiddenException('Only admins can change company verification');
      }
    }

    let slug: string | undefined;
    if (dto.slug) {
      slug = await this.ensureUniqueSlug(dto.slug, id);
    } else if (dto.name) {
      // keep existing slug unless explicitly changed
    }

    return this.prisma.company.update({
      where: { id },
      data: {
        ...(dto.name && { name: dto.name }),
        ...(slug && { slug }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.website !== undefined && { website: dto.website }),
        ...(dto.logoUrl !== undefined && { logoUrl: dto.logoUrl }),
        ...(dto.industry !== undefined && { industry: dto.industry }),
        ...(dto.size !== undefined && { size: dto.size }),
        ...(dto.foundedYear !== undefined && { foundedYear: dto.foundedYear }),
        ...(dto.location !== undefined && { location: dto.location }),
        ...(dto.city !== undefined && { city: dto.city }),
        ...(dto.country !== undefined && { country: dto.country }),
        ...(dto.linkedinUrl !== undefined && { linkedinUrl: dto.linkedinUrl }),
        ...(dto.isVerified !== undefined && { isVerified: dto.isVerified }),
      },
    });
  }

  async remove(id: string) {
    await this.ensureExists(id);

    await this.prisma.company.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return { message: 'Company deleted successfully' };
  }

  private async ensureExists(id: string) {
    const company = await this.prisma.company.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  private async ensureUniqueSlug(base: string, excludeId?: string) {
    const slug = this.slugify(base);
    const existing = await this.prisma.company.findFirst({
      where: {
        slug,
        deletedAt: null,
        ...(excludeId && { NOT: { id: excludeId } }),
      },
      select: { id: true },
    });
    if (existing) {
      if (excludeId) {
        throw new ConflictException('Company slug already in use');
      }
      return `${slug}-${Date.now().toString(36)}`;
    }
    return slug;
  }

  private slugify(text: string) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  private resolveSortBy(sortBy?: string) {
    const allowed = new Set([
      'createdAt',
      'updatedAt',
      'name',
      'industry',
      'foundedYear',
    ]);
    return sortBy && allowed.has(sortBy) ? sortBy : 'createdAt';
  }
}
