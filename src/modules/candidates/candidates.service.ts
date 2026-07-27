import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { ListCandidatesDto, UpdateCandidateDto } from './dto/candidates.dto';

const CANDIDATE_DETAIL_INCLUDE = {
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
  skills: {
    include: { skill: true },
    orderBy: { createdAt: 'asc' as const },
  },
  experiences: {
    orderBy: { startDate: 'desc' as const },
  },
  education: {
    orderBy: { startDate: 'desc' as const },
  },
  certifications: {
    orderBy: { issueDate: 'desc' as const },
  },
  resumes: {
    where: { deletedAt: null, isPrimary: true },
    take: 1,
    orderBy: { createdAt: 'desc' as const },
  },
} satisfies Prisma.CandidateInclude;

const CANDIDATE_LIST_INCLUDE = {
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
  skills: {
    include: { skill: true },
    take: 10,
  },
  _count: {
    select: {
      experiences: true,
      education: true,
      applications: true,
    },
  },
} satisfies Prisma.CandidateInclude;

@Injectable()
export class CandidatesService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyProfile(userId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { userId, deletedAt: null },
      include: CANDIDATE_DETAIL_INCLUDE,
    });
    if (!candidate) throw new NotFoundException('Candidate profile not found');
    return this.toFrontendProfile(candidate);
  }

  async updateMyProfile(userId: string, dto: UpdateCandidateDto) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { userId, deletedAt: null },
      select: { id: true },
    });
    if (!candidate) throw new NotFoundException('Candidate profile not found');

    const userData = this.buildUserUpdateData(dto);
    if (Object.keys(userData).length > 0) {
      await this.prisma.user.update({
        where: { id: userId },
        data: userData,
      });
    }

    const updated = await this.prisma.candidate.update({
      where: { id: candidate.id },
      data: this.buildUpdateData(dto),
      include: CANDIDATE_DETAIL_INCLUDE,
    });

    return this.toFrontendProfile(updated);
  }

  async findAll(query: ListCandidatesDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.CandidateWhereInput = {
      deletedAt: null,
      ...(query.isOpenToWork !== undefined && {
        isOpenToWork: query.isOpenToWork,
      }),
      ...(query.city && { city: { contains: query.city, mode: 'insensitive' } }),
      ...(query.country && {
        country: { contains: query.country, mode: 'insensitive' },
      }),
      ...(query.skill && {
        skills: {
          some: {
            skill: {
              OR: [
                { slug: { equals: query.skill, mode: 'insensitive' } },
                { name: { contains: query.skill, mode: 'insensitive' } },
              ],
            },
          },
        },
      }),
      ...(query.search && {
        OR: [
          { headline: { contains: query.search, mode: 'insensitive' } },
          { summary: { contains: query.search, mode: 'insensitive' } },
          { location: { contains: query.search, mode: 'insensitive' } },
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

    const sortBy = this.resolveSortBy(query.sortBy);
    const sortOrder = query.sortOrder ?? 'desc';

    const [data, total] = await Promise.all([
      this.prisma.candidate.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: CANDIDATE_LIST_INCLUDE,
      }),
      this.prisma.candidate.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async findOne(id: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { id, deletedAt: null },
      include: CANDIDATE_DETAIL_INCLUDE,
    });
    if (!candidate) throw new NotFoundException('Candidate not found');
    return this.toFrontendProfile(candidate);
  }

  async update(id: string, dto: UpdateCandidateDto) {
    await this.ensureExists(id);

    const updated = await this.prisma.candidate.update({
      where: { id },
      data: this.buildUpdateData(dto),
      include: CANDIDATE_DETAIL_INCLUDE,
    });
    return this.toFrontendProfile(updated);
  }

  private buildUpdateData(dto: UpdateCandidateDto): Prisma.CandidateUpdateInput {
    const headline = dto.headline ?? dto.title;
    const summary = dto.summary ?? dto.about ?? dto.bio;
    const linkedinUrl = dto.linkedinUrl ?? dto.linkedin;
    const githubUrl = dto.githubUrl ?? dto.github;
    const portfolioUrl = dto.portfolioUrl ?? dto.portfolio;
    const desiredSalary = dto.desiredSalary ?? dto.salary;
    const isOpenToWork = dto.isOpenToWork ?? dto.openToWork;

    return {
      ...(headline !== undefined && { headline }),
      ...(summary !== undefined && { summary }),
      ...(dto.location !== undefined && { location: dto.location }),
      ...(dto.city !== undefined && { city: dto.city }),
      ...(dto.country !== undefined && { country: dto.country }),
      ...(dto.website !== undefined && { website: dto.website }),
      ...(linkedinUrl !== undefined && { linkedinUrl }),
      ...(githubUrl !== undefined && { githubUrl }),
      ...(portfolioUrl !== undefined && { portfolioUrl }),
      ...(desiredSalary !== undefined && { desiredSalary }),
      ...(dto.currency !== undefined && { currency: dto.currency }),
      ...(dto.availability !== undefined && { availability: dto.availability }),
      ...(isOpenToWork !== undefined && { isOpenToWork }),
    };
  }

  private buildUserUpdateData(dto: UpdateCandidateDto) {
    return {
      ...(dto.firstName !== undefined && { firstName: dto.firstName }),
      ...(dto.lastName !== undefined && { lastName: dto.lastName }),
      ...(dto.phone !== undefined && { phone: dto.phone }),
      ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl }),
    };
  }

  /** Shape response for NovaHire-FE CandidateProfile contract */
  private toFrontendProfile(
    candidate: {
      summary: string | null;
      isOpenToWork: boolean;
      resumes?: Array<{
        id: string;
        fileName: string;
        fileUrl: string;
        mimeType: string;
        isPrimary: boolean;
      }>;
      [key: string]: unknown;
    },
  ) {
    const primaryResume = candidate.resumes?.[0];
    const { resumes, ...rest } = candidate;

    return {
      ...rest,
      about: candidate.summary,
      openToWork: candidate.isOpenToWork,
      resumeUrl: primaryResume?.fileUrl ?? null,
      primaryResume: primaryResume
        ? {
            id: primaryResume.id,
            fileName: primaryResume.fileName,
            fileUrl: primaryResume.fileUrl,
            mimeType: primaryResume.mimeType,
            isPrimary: primaryResume.isPrimary,
          }
        : null,
    };
  }

  private async ensureExists(id: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!candidate) throw new NotFoundException('Candidate not found');
    return candidate;
  }

  private resolveSortBy(sortBy?: string) {
    const allowed = new Set([
      'createdAt',
      'updatedAt',
      'profileScore',
      'desiredSalary',
      'headline',
    ]);
    return sortBy && allowed.has(sortBy) ? sortBy : 'createdAt';
  }
}
