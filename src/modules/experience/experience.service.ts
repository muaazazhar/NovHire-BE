import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  CreateExperienceDto,
  ListExperienceDto,
  UpdateExperienceDto,
} from './dto';

@Injectable()
export class ExperienceService {
  constructor(private readonly prisma: PrismaService) {}

  async findMine(userId: string, query: ListExperienceDto) {
    const candidate = await this.resolveCandidate(userId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ExperienceWhereInput = {
      candidateId: candidate.id,
      ...(query.search && {
        OR: [
          { companyName: { contains: query.search, mode: 'insensitive' } },
          { title: { contains: query.search, mode: 'insensitive' } },
          { location: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.experience.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
      }),
      this.prisma.experience.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async findByCandidateId(candidateId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { id: candidateId, deletedAt: null },
      select: { id: true },
    });
    if (!candidate) throw new NotFoundException('Candidate not found');

    return this.prisma.experience.findMany({
      where: { candidateId },
      orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
    });
  }

  async create(userId: string, dto: CreateExperienceDto) {
    const candidate = await this.resolveCandidate(userId);
    const isCurrent = dto.isCurrent ?? false;
    const endDate = isCurrent ? undefined : dto.endDate;
    this.validateDates(dto.startDate, endDate, isCurrent);

    return this.prisma.experience.create({
      data: {
        candidateId: candidate.id,
        companyName: dto.companyName.trim(),
        title: dto.title.trim(),
        location: dto.location?.trim(),
        description: dto.description,
        startDate: new Date(dto.startDate),
        endDate: endDate ? new Date(endDate) : null,
        isCurrent,
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateExperienceDto) {
    const experience = await this.getOwnedExperience(userId, id);

    const isCurrent =
      dto.isCurrent !== undefined ? dto.isCurrent : experience.isCurrent;
    const startDate = dto.startDate ?? experience.startDate.toISOString();
    let endDate: string | undefined | null =
      dto.endDate !== undefined
        ? dto.endDate
        : experience.endDate?.toISOString();

    if (isCurrent) {
      endDate = null;
    }

    this.validateDates(startDate, endDate ?? undefined, isCurrent);

    return this.prisma.experience.update({
      where: { id },
      data: {
        ...(dto.companyName !== undefined && {
          companyName: dto.companyName.trim(),
        }),
        ...(dto.title !== undefined && { title: dto.title.trim() }),
        ...(dto.location !== undefined && { location: dto.location?.trim() }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.startDate !== undefined && {
          startDate: new Date(dto.startDate),
        }),
        ...(dto.endDate !== undefined || isCurrent
          ? { endDate: endDate ? new Date(endDate) : null }
          : {}),
        ...(dto.isCurrent !== undefined && { isCurrent: dto.isCurrent }),
      },
    });
  }

  async remove(userId: string, id: string) {
    await this.getOwnedExperience(userId, id);
    await this.prisma.experience.delete({ where: { id } });
    return { message: 'Experience deleted successfully' };
  }

  private async resolveCandidate(userId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { userId, deletedAt: null },
      select: { id: true },
    });
    if (!candidate) throw new NotFoundException('Candidate profile not found');
    return candidate;
  }

  private async getOwnedExperience(userId: string, id: string) {
    const candidate = await this.resolveCandidate(userId);
    const experience = await this.prisma.experience.findFirst({
      where: { id, candidateId: candidate.id },
    });
    if (!experience) throw new NotFoundException('Experience not found');
    if (experience.candidateId !== candidate.id) {
      throw new ForbiddenException('You do not own this experience entry');
    }
    return experience;
  }

  private validateDates(
    startDate: string | Date,
    endDate?: string | Date | null,
    isCurrent?: boolean,
  ) {
    const start = new Date(startDate);
    if (Number.isNaN(start.getTime())) {
      throw new BadRequestException('Invalid start date');
    }

    if (isCurrent && endDate) {
      throw new BadRequestException(
        'Current roles cannot have an end date',
      );
    }

    if (endDate) {
      const end = new Date(endDate);
      if (Number.isNaN(end.getTime())) {
        throw new BadRequestException('Invalid end date');
      }
      if (end < start) {
        throw new BadRequestException('End date must be after start date');
      }
    }
  }
}
