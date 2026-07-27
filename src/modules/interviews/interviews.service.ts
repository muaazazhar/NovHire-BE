import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApplicationStatus,
  InterviewStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import { InterviewQueryDto } from './dto/interview-query.dto';
import { ScheduleInterviewDto } from './dto/schedule-interview.dto';
import {
  CancelInterviewDto,
  CompleteInterviewDto,
  UpdateInterviewDto,
} from './dto/update-interview.dto';

const interviewInclude = {
  application: {
    select: {
      id: true,
      status: true,
      jobId: true,
      job: {
        select: {
          id: true,
          title: true,
          slug: true,
          companyId: true,
          company: { select: { id: true, name: true, slug: true } },
        },
      },
    },
  },
  candidate: {
    select: {
      id: true,
      headline: true,
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          avatarUrl: true,
        },
      },
    },
  },
  scheduledBy: {
    select: {
      id: true,
      title: true,
      user: {
        select: { id: true, firstName: true, lastName: true, avatarUrl: true },
      },
    },
  },
} satisfies Prisma.InterviewInclude;

@Injectable()
export class InterviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async schedule(user: AuthenticatedUser, dto: ScheduleInterviewDto) {
    const recruiter = await this.requireRecruiter(user.id);

    const application = await this.prisma.application.findFirst({
      where: { id: dto.applicationId, deletedAt: null },
      include: { job: true },
    });
    if (!application) throw new NotFoundException('Application not found');

    if (
      user.role !== RoleSlug.ADMIN &&
      application.job.companyId !== recruiter.companyId
    ) {
      throw new ForbiddenException(
        'You can only schedule interviews for your company applications',
      );
    }

    const blocked: ApplicationStatus[] = [
      ApplicationStatus.REJECTED,
      ApplicationStatus.WITHDRAWN,
    ];
    if (blocked.includes(application.status)) {
      throw new BadRequestException(
        'Cannot schedule interview for rejected or withdrawn applications',
      );
    }

    const scheduledAt = new Date(dto.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) {
      throw new BadRequestException('Invalid scheduledAt');
    }

    return this.prisma.$transaction(async (tx) => {
      const interview = await tx.interview.create({
        data: {
          applicationId: application.id,
          candidateId: application.candidateId,
          scheduledById: recruiter.id,
          title: dto.title,
          type: dto.type,
          status: InterviewStatus.SCHEDULED,
          scheduledAt,
          durationMins: dto.durationMins ?? 60,
          location: dto.location,
          meetingUrl: dto.meetingUrl,
          notes: dto.notes,
        },
        include: interviewInclude,
      });

      const advanced: ApplicationStatus[] = [
        ApplicationStatus.INTERVIEW,
        ApplicationStatus.TECHNICAL,
        ApplicationStatus.OFFER,
        ApplicationStatus.HIRED,
      ];
      if (!advanced.includes(application.status)) {
        const interviewStage = await tx.applicationStage.findFirst({
          where: { jobId: application.jobId, slug: 'interview' },
        });

        await tx.application.update({
          where: { id: application.id },
          data: {
            status: ApplicationStatus.INTERVIEW,
            ...(interviewStage && { stageId: interviewStage.id }),
          },
        });

        await tx.applicationStageHistory.create({
          data: {
            applicationId: application.id,
            fromStageId: application.stageId,
            toStageId: interviewStage?.id ?? application.stageId,
            fromStatus: application.status,
            toStatus: ApplicationStatus.INTERVIEW,
            changedById: user.id,
            note: 'Interview scheduled',
          },
        });
      }

      return interview;
    });
  }

  async findAll(user: AuthenticatedUser, query: InterviewQueryDto) {
    const where = await this.buildScopedWhere(user, query);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const sortBy = this.resolveSortField(query.sortBy);
    const sortOrder = query.sortOrder ?? 'desc';

    const [data, total] = await this.prisma.$transaction([
      this.prisma.interview.findMany({
        where,
        include: interviewInclude,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.interview.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async findOne(user: AuthenticatedUser, id: string) {
    const interview = await this.prisma.interview.findFirst({
      where: { id, deletedAt: null },
      include: interviewInclude,
    });
    if (!interview) throw new NotFoundException('Interview not found');
    await this.assertInterviewAccess(user, interview);
    return interview;
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateInterviewDto) {
    const interview = await this.getManagedInterview(user, id);

    if (
      interview.status === InterviewStatus.COMPLETED ||
      interview.status === InterviewStatus.CANCELLED
    ) {
      throw new BadRequestException(
        `Cannot update a ${interview.status.toLowerCase()} interview`,
      );
    }

    const { applicationId: _a, ...rest } = dto;

    const nextStatus =
      rest.status ??
      (rest.scheduledAt ? InterviewStatus.RESCHEDULED : undefined);

    return this.prisma.interview.update({
      where: { id },
      data: {
        title: rest.title,
        type: rest.type,
        status: nextStatus,
        scheduledAt: rest.scheduledAt ? new Date(rest.scheduledAt) : undefined,
        durationMins: rest.durationMins,
        location: rest.location,
        meetingUrl: rest.meetingUrl,
        notes: rest.notes,
      },
      include: interviewInclude,
    });
  }

  async cancel(
    user: AuthenticatedUser,
    id: string,
    dto: CancelInterviewDto,
  ) {
    const interview = await this.getManagedInterview(user, id);
    if (interview.status === InterviewStatus.CANCELLED) {
      throw new BadRequestException('Interview is already cancelled');
    }
    if (interview.status === InterviewStatus.COMPLETED) {
      throw new BadRequestException('Cannot cancel a completed interview');
    }

    return this.prisma.interview.update({
      where: { id },
      data: {
        status: InterviewStatus.CANCELLED,
        cancelledAt: new Date(),
        notes: dto.notes ?? interview.notes,
      },
      include: interviewInclude,
    });
  }

  async complete(
    user: AuthenticatedUser,
    id: string,
    dto: CompleteInterviewDto,
  ) {
    const interview = await this.getManagedInterview(user, id);
    if (interview.status === InterviewStatus.CANCELLED) {
      throw new BadRequestException('Cannot complete a cancelled interview');
    }
    if (interview.status === InterviewStatus.COMPLETED) {
      throw new BadRequestException('Interview is already completed');
    }

    return this.prisma.interview.update({
      where: { id },
      data: {
        status: InterviewStatus.COMPLETED,
        completedAt: new Date(),
        feedback: dto.feedback,
        rating: dto.rating,
        notes: dto.notes ?? interview.notes,
      },
      include: interviewInclude,
    });
  }

  async softDelete(user: AuthenticatedUser, id: string) {
    await this.getManagedInterview(user, id);
    await this.prisma.interview.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { message: 'Interview deleted successfully' };
  }

  private async buildScopedWhere(
    user: AuthenticatedUser,
    query: InterviewQueryDto,
  ): Promise<Prisma.InterviewWhereInput> {
    const base: Prisma.InterviewWhereInput = {
      deletedAt: null,
      ...(query.applicationId && { applicationId: query.applicationId }),
      ...(query.candidateId && { candidateId: query.candidateId }),
      ...(query.recruiterId && { scheduledById: query.recruiterId }),
      ...(query.status && { status: query.status }),
      ...(query.type && { type: query.type }),
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { notes: { contains: query.search, mode: 'insensitive' } },
          { feedback: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    if (user.role === RoleSlug.ADMIN) return base;

    if (user.role === RoleSlug.CANDIDATE) {
      const candidate = await this.requireCandidate(user.id);
      return { ...base, candidateId: candidate.id };
    }

    const recruiter = await this.requireRecruiter(user.id);
    return {
      ...base,
      OR: [
        { scheduledById: recruiter.id },
        { application: { job: { companyId: recruiter.companyId } } },
      ],
    };
  }

  private async getManagedInterview(user: AuthenticatedUser, id: string) {
    const interview = await this.prisma.interview.findFirst({
      where: { id, deletedAt: null },
      include: {
        application: { include: { job: true } },
      },
    });
    if (!interview) throw new NotFoundException('Interview not found');

    if (user.role === RoleSlug.ADMIN) return interview;

    const recruiter = await this.requireRecruiter(user.id);
    if (interview.application.job.companyId !== recruiter.companyId) {
      throw new ForbiddenException(
        'You can only manage interviews for your company',
      );
    }
    return interview;
  }

  private async assertInterviewAccess(
    user: AuthenticatedUser,
    interview: {
      candidateId: string;
      scheduledById: string;
      application: { job: { companyId: string } };
    },
  ) {
    if (user.role === RoleSlug.ADMIN) return;

    if (user.role === RoleSlug.CANDIDATE) {
      const candidate = await this.requireCandidate(user.id);
      if (candidate.id !== interview.candidateId) {
        throw new ForbiddenException('Access denied');
      }
      return;
    }

    const recruiter = await this.requireRecruiter(user.id);
    if (interview.application.job.companyId !== recruiter.companyId) {
      throw new ForbiddenException('Access denied');
    }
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

  private async requireCandidate(userId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { userId, deletedAt: null },
    });
    if (!candidate) {
      throw new ForbiddenException('Candidate profile required');
    }
    return candidate;
  }

  private resolveSortField(sortBy?: string) {
    const allowed = new Set([
      'scheduledAt',
      'createdAt',
      'updatedAt',
      'status',
      'rating',
    ]);
    return sortBy && allowed.has(sortBy) ? sortBy : 'scheduledAt';
  }
}
