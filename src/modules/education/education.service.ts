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
  CreateEducationDto,
  ListEducationDto,
  UpdateEducationDto,
} from './dto';

@Injectable()
export class EducationService {
  constructor(private readonly prisma: PrismaService) {}

  async findMine(userId: string, query: ListEducationDto) {
    const candidate = await this.resolveCandidate(userId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.EducationWhereInput = {
      candidateId: candidate.id,
      ...(query.search && {
        OR: [
          { institution: { contains: query.search, mode: 'insensitive' } },
          { degree: { contains: query.search, mode: 'insensitive' } },
          { fieldOfStudy: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.education.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.education.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async create(userId: string, dto: CreateEducationDto) {
    const candidate = await this.resolveCandidate(userId);
    this.validateDates(dto.startDate, dto.endDate);

    return this.prisma.education.create({
      data: {
        candidateId: candidate.id,
        institution: dto.institution.trim(),
        degree: dto.degree.trim(),
        fieldOfStudy: dto.fieldOfStudy?.trim(),
        description: dto.description,
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        grade: dto.grade?.trim(),
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateEducationDto) {
    const education = await this.getOwnedEducation(userId, id);

    const startDate =
      dto.startDate !== undefined
        ? dto.startDate
        : education.startDate?.toISOString();
    const endDate =
      dto.endDate !== undefined
        ? dto.endDate
        : education.endDate?.toISOString();

    this.validateDates(startDate ?? undefined, endDate ?? undefined);

    return this.prisma.education.update({
      where: { id },
      data: {
        ...(dto.institution !== undefined && {
          institution: dto.institution.trim(),
        }),
        ...(dto.degree !== undefined && { degree: dto.degree.trim() }),
        ...(dto.fieldOfStudy !== undefined && {
          fieldOfStudy: dto.fieldOfStudy?.trim(),
        }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.startDate !== undefined && {
          startDate: dto.startDate ? new Date(dto.startDate) : null,
        }),
        ...(dto.endDate !== undefined && {
          endDate: dto.endDate ? new Date(dto.endDate) : null,
        }),
        ...(dto.grade !== undefined && { grade: dto.grade?.trim() }),
      },
    });
  }

  async remove(userId: string, id: string) {
    await this.getOwnedEducation(userId, id);
    await this.prisma.education.delete({ where: { id } });
    return { message: 'Education deleted successfully' };
  }

  private async resolveCandidate(userId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { userId, deletedAt: null },
      select: { id: true },
    });
    if (!candidate) throw new NotFoundException('Candidate profile not found');
    return candidate;
  }

  private async getOwnedEducation(userId: string, id: string) {
    const candidate = await this.resolveCandidate(userId);
    const education = await this.prisma.education.findFirst({
      where: { id, candidateId: candidate.id },
    });
    if (!education) throw new NotFoundException('Education not found');
    if (education.candidateId !== candidate.id) {
      throw new ForbiddenException('You do not own this education entry');
    }
    return education;
  }

  private validateDates(startDate?: string | Date | null, endDate?: string | Date | null) {
    if (!startDate || !endDate) return;

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime())) {
      throw new BadRequestException('Invalid start date');
    }
    if (Number.isNaN(end.getTime())) {
      throw new BadRequestException('Invalid end date');
    }
    if (end < start) {
      throw new BadRequestException('End date must be after start date');
    }
  }
}
