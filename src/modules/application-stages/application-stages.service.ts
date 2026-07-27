import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { DEFAULT_ATS_STAGES, RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import { CreateStageDto } from './dto/create-stage.dto';
import { ReorderStagesDto, UpdateStageDto } from './dto/update-stage.dto';

@Injectable()
export class ApplicationStagesService {
  constructor(private readonly prisma: PrismaService) {}

  async findByJob(jobId: string) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, deletedAt: null },
    });
    if (!job) throw new NotFoundException('Job not found');

    return this.prisma.applicationStage.findMany({
      where: { jobId },
      orderBy: { order: 'asc' },
    });
  }

  async findDefaults() {
    const global = await this.prisma.applicationStage.findMany({
      where: { jobId: null },
      orderBy: { order: 'asc' },
    });

    if (global.length) return global;

    return DEFAULT_ATS_STAGES.map((stage) => ({
      id: null,
      jobId: null,
      name: stage.name,
      slug: stage.slug,
      description: null,
      order: stage.order,
      color: stage.color,
      isDefault: 'isDefault' in stage ? Boolean(stage.isDefault) : false,
      isTerminal: 'isTerminal' in stage ? Boolean(stage.isTerminal) : false,
      createdAt: null,
      updatedAt: null,
      isTemplate: true,
    }));
  }

  async create(user: AuthenticatedUser, jobId: string, dto: CreateStageDto) {
    await this.assertJobAccess(user, jobId);

    const slug = dto.slug?.trim() || this.slugify(dto.name);
    const existing = await this.prisma.applicationStage.findFirst({
      where: { jobId, slug },
    });
    if (existing) {
      throw new ConflictException(`Stage slug "${slug}" already exists for this job`);
    }

    let order = dto.order;
    if (order == null) {
      const max = await this.prisma.applicationStage.aggregate({
        where: { jobId },
        _max: { order: true },
      });
      order = (max._max.order ?? 0) + 1;
    }

    if (dto.isDefault) {
      await this.prisma.applicationStage.updateMany({
        where: { jobId, isDefault: true },
        data: { isDefault: false },
      });
    }

    return this.prisma.applicationStage.create({
      data: {
        jobId,
        name: dto.name,
        slug,
        description: dto.description,
        order,
        color: dto.color,
        isDefault: dto.isDefault ?? false,
        isTerminal: dto.isTerminal ?? false,
      },
    });
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateStageDto) {
    const stage = await this.prisma.applicationStage.findUnique({
      where: { id },
    });
    if (!stage) throw new NotFoundException('Stage not found');
    if (!stage.jobId) {
      throw new BadRequestException('Global default stages cannot be updated here');
    }

    await this.assertJobAccess(user, stage.jobId);

    const slug = dto.slug?.trim() || (dto.name ? this.slugify(dto.name) : undefined);
    if (slug && slug !== stage.slug) {
      const conflict = await this.prisma.applicationStage.findFirst({
        where: { jobId: stage.jobId, slug, id: { not: id } },
      });
      if (conflict) {
        throw new ConflictException(`Stage slug "${slug}" already exists for this job`);
      }
    }

    if (dto.isDefault === true) {
      await this.prisma.applicationStage.updateMany({
        where: { jobId: stage.jobId, isDefault: true, id: { not: id } },
        data: { isDefault: false },
      });
    }

    return this.prisma.applicationStage.update({
      where: { id },
      data: {
        name: dto.name,
        slug,
        description: dto.description,
        order: dto.order,
        color: dto.color,
        isDefault: dto.isDefault,
        isTerminal: dto.isTerminal,
      },
    });
  }

  async reorder(user: AuthenticatedUser, jobId: string, dto: ReorderStagesDto) {
    await this.assertJobAccess(user, jobId);

    const stages = await this.prisma.applicationStage.findMany({
      where: { jobId },
    });
    const stageIds = new Set(stages.map((s) => s.id));
    for (const item of dto.stages) {
      if (!stageIds.has(item.id)) {
        throw new BadRequestException(
          `Stage ${item.id} does not belong to this job`,
        );
      }
    }

    await this.prisma.$transaction(
      dto.stages.map((item) =>
        this.prisma.applicationStage.update({
          where: { id: item.id },
          data: { order: item.order },
        }),
      ),
    );

    return this.findByJob(jobId);
  }

  async remove(user: AuthenticatedUser, id: string) {
    const stage = await this.prisma.applicationStage.findUnique({
      where: { id },
    });
    if (!stage) throw new NotFoundException('Stage not found');
    if (!stage.jobId) {
      throw new BadRequestException('Global default stages cannot be deleted');
    }

    await this.assertJobAccess(user, stage.jobId);

    if (stage.isDefault) {
      throw new BadRequestException('Cannot delete the default applied stage');
    }

    const inUse = await this.prisma.application.count({
      where: { stageId: id, deletedAt: null },
    });
    if (inUse > 0) {
      throw new BadRequestException(
        'Cannot delete a stage that still has applications',
      );
    }

    await this.prisma.applicationStage.delete({ where: { id } });
    return { message: 'Stage deleted successfully' };
  }

  async seedDefaults(user: AuthenticatedUser, jobId: string) {
    await this.assertJobAccess(user, jobId);

    const existing = await this.prisma.applicationStage.count({
      where: { jobId },
    });
    if (existing > 0) {
      throw new ConflictException('Job already has application stages');
    }

    await this.prisma.applicationStage.createMany({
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

    return this.findByJob(jobId);
  }

  private async assertJobAccess(user: AuthenticatedUser, jobId: string) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, deletedAt: null },
    });
    if (!job) throw new NotFoundException('Job not found');

    if (user.role === RoleSlug.ADMIN) return job;

    const recruiter = await this.prisma.recruiter.findFirst({
      where: { userId: user.id, deletedAt: null },
    });
    if (!recruiter || recruiter.companyId !== job.companyId) {
      throw new ForbiddenException(
        'You can only manage stages for your company jobs',
      );
    }
    return job;
  }

  private slugify(text: string) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 100);
  }
}
