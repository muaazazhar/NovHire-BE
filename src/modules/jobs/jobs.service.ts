import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { JobStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { buildPaginatedResult, resolvePageLimit, resolveSort } from '../../common/dto/pagination.dto';
import { DEFAULT_ATS_STAGES, RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import { AttachSkillsDto } from './dto/attach-skills.dto';
import { CreateJobDto } from './dto/create-job.dto';
import { JobQueryDto } from './dto/job-query.dto';
import { UpdateJobDto } from './dto/update-job.dto';

const jobInclude = {
  company: {
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      industry: true,
      location: true,
      isVerified: true,
    },
  },
  postedBy: {
    select: {
      id: true,
      title: true,
      user: {
        select: { id: true, firstName: true, lastName: true, avatarUrl: true },
      },
    },
  },
  skills: {
    include: {
      skill: { select: { id: true, name: true, slug: true, category: true } },
    },
  },
  stages: { orderBy: { order: 'asc' as const } },
} satisfies Prisma.JobInclude;

@Injectable()
export class JobsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(user: AuthenticatedUser, dto: CreateJobDto) {
    const recruiter = await this.requireRecruiter(user.id);
    const slug = await this.ensureUniqueSlug(recruiter.companyId, dto.title);
    const status = dto.status ?? JobStatus.DRAFT;
    const publishNow = status === JobStatus.PUBLISHED;

    if (dto.salaryMin != null && dto.salaryMax != null && dto.salaryMin > dto.salaryMax) {
      throw new BadRequestException('salaryMin cannot be greater than salaryMax');
    }

    if (dto.skills?.length) {
      await this.assertSkillsExist(dto.skills.map((s) => s.skillId));
    }

    const job = await this.prisma.$transaction(async (tx) => {
      const created = await tx.job.create({
        data: {
          companyId: recruiter.companyId,
          postedById: recruiter.id,
          title: dto.title,
          slug,
          description: dto.description,
          requirements: dto.requirements,
          responsibilities: dto.responsibilities,
          benefits: dto.benefits,
          employmentType: dto.employmentType,
          experienceLevel: dto.experienceLevel,
          location: dto.location,
          city: dto.city,
          country: dto.country,
          isRemote: dto.isRemote ?? false,
          salaryMin: dto.salaryMin,
          salaryMax: dto.salaryMax,
          currency: dto.currency ?? 'USD',
          status,
          openings: dto.openings ?? 1,
          closesAt: dto.closesAt ? new Date(dto.closesAt) : undefined,
          publishedAt: publishNow ? new Date() : undefined,
          skills: dto.skills?.length
            ? {
                create: dto.skills.map((s) => ({
                  skillId: s.skillId,
                  isRequired: s.isRequired ?? true,
                })),
              }
            : undefined,
        },
        include: jobInclude,
      });

      if (publishNow) {
        await this.createDefaultStages(tx, created.id);
      }

      return tx.job.findUniqueOrThrow({
        where: { id: created.id },
        include: jobInclude,
      });
    });

    return job;
  }

  async findPublished(query: JobQueryDto) {
    const { page, limit } = resolvePageLimit(query);
    const skip = (page - 1) * limit;

    const where: Prisma.JobWhereInput = {
      deletedAt: null,
      status: JobStatus.PUBLISHED,
      ...(query.employmentType && { employmentType: query.employmentType }),
      ...(query.experienceLevel && { experienceLevel: query.experienceLevel }),
      ...(query.isRemote !== undefined && { isRemote: query.isRemote }),
      ...(query.companyId && { companyId: query.companyId }),
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
          { location: { contains: query.search, mode: 'insensitive' } },
          { city: { contains: query.search, mode: 'insensitive' } },
          { company: { name: { contains: query.search, mode: 'insensitive' } } },
        ],
      }),
    };

    const resolved = resolveSort(query);
    const sortBy = this.resolveSortField(resolved.sortBy);
    const sortOrder = resolved.sortOrder;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.job.findMany({
        where,
        include: jobInclude,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.job.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async findMine(user: AuthenticatedUser, query: JobQueryDto) {
    const recruiter = await this.requireRecruiter(user.id);
    const { page, limit } = resolvePageLimit(query);
    const skip = (page - 1) * limit;

    const where: Prisma.JobWhereInput = {
      deletedAt: null,
      companyId: recruiter.companyId,
      ...(query.status && { status: query.status }),
      ...(query.employmentType && { employmentType: query.employmentType }),
      ...(query.experienceLevel && { experienceLevel: query.experienceLevel }),
      ...(query.isRemote !== undefined && { isRemote: query.isRemote }),
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const resolved = resolveSort(query);
    const sortBy = this.resolveSortField(resolved.sortBy);
    const sortOrder = resolved.sortOrder;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.job.findMany({
        where,
        include: jobInclude,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.job.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async findByIdOrSlug(idOrSlug: string) {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        idOrSlug,
      );

    const job = await this.prisma.job.findFirst({
      where: {
        deletedAt: null,
        ...(isUuid ? { id: idOrSlug } : { slug: idOrSlug }),
      },
      include: jobInclude,
    });

    if (!job) throw new NotFoundException('Job not found');

    const updated = await this.prisma.job.update({
      where: { id: job.id },
      data: { viewCount: { increment: 1 } },
      include: jobInclude,
    });

    return updated;
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateJobDto) {
    const job = await this.getManagedJob(user, id);

    if (dto.salaryMin != null && dto.salaryMax != null && dto.salaryMin > dto.salaryMax) {
      throw new BadRequestException('salaryMin cannot be greater than salaryMax');
    }

    if (dto.skills?.length) {
      await this.assertSkillsExist(dto.skills.map((s) => s.skillId));
    }

    const titleChanged = dto.title && dto.title !== job.title;
    const slug = titleChanged
      ? await this.ensureUniqueSlug(job.companyId, dto.title!, job.id)
      : undefined;

    const becomingPublished =
      dto.status === JobStatus.PUBLISHED && job.status !== JobStatus.PUBLISHED;

    return this.prisma.$transaction(async (tx) => {
      if (dto.skills) {
        await tx.jobSkill.deleteMany({ where: { jobId: id } });
        await tx.jobSkill.createMany({
          data: dto.skills.map((s) => ({
            jobId: id,
            skillId: s.skillId,
            isRequired: s.isRequired ?? true,
          })),
        });
      }

      await tx.job.update({
        where: { id },
        data: {
          title: dto.title,
          slug,
          description: dto.description,
          requirements: dto.requirements,
          responsibilities: dto.responsibilities,
          benefits: dto.benefits,
          employmentType: dto.employmentType,
          experienceLevel: dto.experienceLevel,
          location: dto.location,
          city: dto.city,
          country: dto.country,
          isRemote: dto.isRemote,
          salaryMin: dto.salaryMin,
          salaryMax: dto.salaryMax,
          currency: dto.currency,
          openings: dto.openings,
          closesAt: dto.closesAt ? new Date(dto.closesAt) : undefined,
          status: dto.status,
          ...(becomingPublished && {
            publishedAt: job.publishedAt ?? new Date(),
          }),
        },
      });

      if (becomingPublished) {
        const stageCount = await tx.applicationStage.count({ where: { jobId: id } });
        if (stageCount === 0) {
          await this.createDefaultStages(tx, id);
        }
      }

      return tx.job.findUniqueOrThrow({ where: { id }, include: jobInclude });
    });
  }

  async softDelete(user: AuthenticatedUser, id: string) {
    await this.getManagedJob(user, id);
    await this.prisma.job.update({
      where: { id },
      data: { deletedAt: new Date(), status: JobStatus.ARCHIVED },
    });
    return { message: 'Job deleted successfully' };
  }

  async publish(user: AuthenticatedUser, id: string) {
    const job = await this.getManagedJob(user, id);
    if (job.status === JobStatus.PUBLISHED) {
      throw new BadRequestException('Job is already published');
    }

    return this.prisma.$transaction(async (tx) => {
      const stageCount = await tx.applicationStage.count({ where: { jobId: id } });
      if (stageCount === 0) {
        await this.createDefaultStages(tx, id);
      }

      return tx.job.update({
        where: { id },
        data: {
          status: JobStatus.PUBLISHED,
          publishedAt: job.publishedAt ?? new Date(),
        },
        include: jobInclude,
      });
    });
  }

  async close(user: AuthenticatedUser, id: string) {
    await this.getManagedJob(user, id);
    return this.prisma.job.update({
      where: { id },
      data: { status: JobStatus.CLOSED, closesAt: new Date() },
      include: jobInclude,
    });
  }

  async archive(user: AuthenticatedUser, id: string) {
    await this.getManagedJob(user, id);
    return this.prisma.job.update({
      where: { id },
      data: { status: JobStatus.ARCHIVED },
      include: jobInclude,
    });
  }

  async attachSkills(user: AuthenticatedUser, id: string, dto: AttachSkillsDto) {
    await this.getManagedJob(user, id);
    await this.assertSkillsExist(dto.skills.map((s) => s.skillId));

    await this.prisma.$transaction(async (tx) => {
      for (const skill of dto.skills) {
        await tx.jobSkill.upsert({
          where: {
            jobId_skillId: { jobId: id, skillId: skill.skillId },
          },
          create: {
            jobId: id,
            skillId: skill.skillId,
            isRequired: skill.isRequired ?? true,
          },
          update: {
            isRequired: skill.isRequired ?? true,
          },
        });
      }
    });

    return this.prisma.job.findUniqueOrThrow({
      where: { id },
      include: jobInclude,
    });
  }

  private async createDefaultStages(
    tx: Prisma.TransactionClient,
    jobId: string,
  ) {
    await tx.applicationStage.createMany({
      data: DEFAULT_ATS_STAGES.map((stage) => ({
        jobId,
        name: stage.name,
        slug: stage.slug,
        order: stage.order,
        color: stage.color,
        isDefault: 'isDefault' in stage ? Boolean(stage.isDefault) : false,
        isTerminal: 'isTerminal' in stage ? Boolean(stage.isTerminal) : false,
      })),
    });
  }

  private async getManagedJob(user: AuthenticatedUser, id: string) {
    const job = await this.prisma.job.findFirst({
      where: { id, deletedAt: null },
    });
    if (!job) throw new NotFoundException('Job not found');

    if (user.role === RoleSlug.ADMIN) return job;

    const recruiter = await this.requireRecruiter(user.id);
    if (job.companyId !== recruiter.companyId) {
      throw new ForbiddenException('You can only manage jobs for your company');
    }
    return job;
  }

  private async requireRecruiter(userId: string) {
    const recruiter = await this.prisma.recruiter.findFirst({
      where: { userId, deletedAt: null },
    });
    if (!recruiter) {
      throw new ForbiddenException('Recruiter profile required');
    }
    return recruiter;
  }

  private async assertSkillsExist(skillIds: string[]) {
    const unique = [...new Set(skillIds)];
    const count = await this.prisma.skill.count({
      where: { id: { in: unique } },
    });
    if (count !== unique.length) {
      throw new BadRequestException('One or more skills do not exist');
    }
  }

  private async ensureUniqueSlug(
    companyId: string,
    title: string,
    excludeJobId?: string,
  ) {
    const base = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 220);

    let slug = base || `job-${Date.now().toString(36)}`;
    let attempt = 0;

    while (true) {
      const existing = await this.prisma.job.findFirst({
        where: {
          companyId,
          slug,
          deletedAt: null,
          ...(excludeJobId && { id: { not: excludeJobId } }),
        },
      });
      if (!existing) return slug;
      attempt += 1;
      slug = `${base}-${attempt}`;
      if (attempt > 50) {
        throw new ConflictException('Unable to generate unique job slug');
      }
    }
  }

  private resolveSortField(sortBy?: string) {
    const allowed = new Set([
      'createdAt',
      'publishedAt',
      'title',
      'salaryMin',
      'salaryMax',
      'viewCount',
      'applicationCount',
      'updatedAt',
    ]);
    return sortBy && allowed.has(sortBy) ? sortBy : 'createdAt';
  }
}
