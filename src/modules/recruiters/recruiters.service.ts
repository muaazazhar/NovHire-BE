import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import { ListRecruitersDto, UpdateRecruiterDto } from './dto/recruiters.dto';

const RECRUITER_INCLUDE = {
  user: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      avatarUrl: true,
      status: true,
    },
  },
  company: {
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      industry: true,
    },
  },
} satisfies Prisma.RecruiterInclude;

@Injectable()
export class RecruitersService {
  constructor(private readonly prisma: PrismaService) {}

  async findByCompany(companyId: string, query: ListRecruitersDto) {
    const company = await this.prisma.company.findFirst({
      where: { id: companyId, deletedAt: null },
      select: { id: true },
    });
    if (!company) throw new NotFoundException('Company not found');

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.RecruiterWhereInput = {
      companyId,
      deletedAt: null,
      ...(query.isPrimary !== undefined && { isPrimary: query.isPrimary }),
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { bio: { contains: query.search, mode: 'insensitive' } },
          {
            user: {
              OR: [
                { firstName: { contains: query.search, mode: 'insensitive' } },
                { lastName: { contains: query.search, mode: 'insensitive' } },
                { email: { contains: query.search, mode: 'insensitive' } },
              ],
            },
          },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.recruiter.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
        include: RECRUITER_INCLUDE,
      }),
      this.prisma.recruiter.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async findOne(id: string) {
    const recruiter = await this.prisma.recruiter.findFirst({
      where: { id, deletedAt: null },
      include: RECRUITER_INCLUDE,
    });
    if (!recruiter) throw new NotFoundException('Recruiter not found');
    return recruiter;
  }

  async getMyProfile(userId: string) {
    const recruiter = await this.prisma.recruiter.findFirst({
      where: { userId, deletedAt: null },
      include: RECRUITER_INCLUDE,
    });
    if (!recruiter) throw new NotFoundException('Recruiter profile not found');
    return recruiter;
  }

  async updateMyProfile(userId: string, dto: UpdateRecruiterDto) {
    const recruiter = await this.prisma.recruiter.findFirst({
      where: { userId, deletedAt: null },
    });
    if (!recruiter) throw new NotFoundException('Recruiter profile not found');

    return this.applyUpdate(recruiter.id, dto, false);
  }

  async update(
    id: string,
    dto: UpdateRecruiterDto,
    actor: AuthenticatedUser,
  ) {
    const recruiter = await this.prisma.recruiter.findFirst({
      where: { id, deletedAt: null },
    });
    if (!recruiter) throw new NotFoundException('Recruiter not found');

    const isAdmin = actor.role === RoleSlug.ADMIN;
    const isOwner = recruiter.userId === actor.id;
    if (!isAdmin && !isOwner) {
      throw new ForbiddenException('You can only update your own profile');
    }

    return this.applyUpdate(id, dto, isAdmin);
  }

  private async applyUpdate(
    id: string,
    dto: UpdateRecruiterDto,
    allowCompanyChange: boolean,
  ) {
    if (dto.companyId) {
      if (!allowCompanyChange) {
        throw new ForbiddenException('Only admins can change company assignment');
      }
      const company = await this.prisma.company.findFirst({
        where: { id: dto.companyId, deletedAt: null },
        select: { id: true },
      });
      if (!company) throw new NotFoundException('Company not found');
    }

    if (dto.isPrimary) {
      const current = await this.prisma.recruiter.findUniqueOrThrow({
        where: { id },
      });
      await this.prisma.recruiter.updateMany({
        where: {
          companyId: current.companyId,
          deletedAt: null,
          NOT: { id },
        },
        data: { isPrimary: false },
      });
    }

    return this.prisma.recruiter.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.bio !== undefined && { bio: dto.bio }),
        ...(dto.isPrimary !== undefined && { isPrimary: dto.isPrimary }),
        ...(dto.companyId && allowCompanyChange && { companyId: dto.companyId }),
      },
      include: RECRUITER_INCLUDE,
    });
  }
}
