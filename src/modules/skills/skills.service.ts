import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, SkillLevel } from '@prisma/client';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  AddCandidateSkillDto,
  CreateSkillDto,
  ListSkillsDto,
  UpdateCandidateSkillDto,
  UpdateSkillDto,
} from './dto';

const CANDIDATE_SKILL_INCLUDE = {
  skill: true,
} satisfies Prisma.CandidateSkillInclude;

@Injectable()
export class SkillsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListSkillsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.SkillWhereInput = {
      ...(query.category && {
        category: { equals: query.category, mode: 'insensitive' },
      }),
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
          { category: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const sortBy = this.resolveSortBy(query.sortBy);
    const sortOrder = query.sortOrder ?? 'asc';

    const [data, total] = await Promise.all([
      this.prisma.skill.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.skill.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async findOne(id: string) {
    const skill = await this.prisma.skill.findUnique({ where: { id } });
    if (!skill) throw new NotFoundException('Skill not found');
    return skill;
  }

  async create(dto: CreateSkillDto) {
    const slug = await this.ensureUniqueSlug(dto.slug || this.slugify(dto.name));

    try {
      return await this.prisma.skill.create({
        data: {
          name: dto.name.trim(),
          slug,
          category: dto.category?.trim(),
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Skill name or slug already exists');
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateSkillDto) {
    await this.ensureSkillExists(id);

    const data: Prisma.SkillUpdateInput = {
      ...(dto.name !== undefined && { name: dto.name.trim() }),
      ...(dto.category !== undefined && { category: dto.category?.trim() }),
    };

    if (dto.slug !== undefined || dto.name !== undefined) {
      const base = dto.slug?.trim() || (dto.name ? this.slugify(dto.name) : undefined);
      if (base) {
        data.slug = await this.ensureUniqueSlug(base, id);
      }
    }

    try {
      return await this.prisma.skill.update({ where: { id }, data });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Skill name or slug already exists');
      }
      throw error;
    }
  }

  async remove(id: string) {
    await this.ensureSkillExists(id);
    await this.prisma.skill.delete({ where: { id } });
    return { message: 'Skill deleted successfully' };
  }

  async listMySkills(userId: string) {
    const candidate = await this.resolveCandidate(userId);
    return this.prisma.candidateSkill.findMany({
      where: { candidateId: candidate.id },
      include: CANDIDATE_SKILL_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
  }

  async addMySkill(userId: string, dto: AddCandidateSkillDto) {
    const candidate = await this.resolveCandidate(userId);
    await this.ensureSkillExists(dto.skillId);

    const existing = await this.prisma.candidateSkill.findUnique({
      where: {
        candidateId_skillId: {
          candidateId: candidate.id,
          skillId: dto.skillId,
        },
      },
    });
    if (existing) {
      throw new ConflictException('Skill already added to your profile');
    }

    return this.prisma.candidateSkill.create({
      data: {
        candidateId: candidate.id,
        skillId: dto.skillId,
        level: dto.level ?? SkillLevel.INTERMEDIATE,
        yearsOfExp: dto.yearsOfExp,
      },
      include: CANDIDATE_SKILL_INCLUDE,
    });
  }

  async updateMySkill(
    userId: string,
    candidateSkillId: string,
    dto: UpdateCandidateSkillDto,
  ) {
    const candidate = await this.resolveCandidate(userId);
    const candidateSkill = await this.prisma.candidateSkill.findFirst({
      where: { id: candidateSkillId, candidateId: candidate.id },
    });
    if (!candidateSkill) {
      throw new NotFoundException('Candidate skill not found');
    }

    return this.prisma.candidateSkill.update({
      where: { id: candidateSkillId },
      data: {
        ...(dto.level !== undefined && { level: dto.level }),
        ...(dto.yearsOfExp !== undefined && { yearsOfExp: dto.yearsOfExp }),
      },
      include: CANDIDATE_SKILL_INCLUDE,
    });
  }

  async removeMySkill(userId: string, candidateSkillId: string) {
    const candidate = await this.resolveCandidate(userId);
    const candidateSkill = await this.prisma.candidateSkill.findFirst({
      where: { id: candidateSkillId, candidateId: candidate.id },
    });
    if (!candidateSkill) {
      throw new NotFoundException('Candidate skill not found');
    }

    await this.prisma.candidateSkill.delete({ where: { id: candidateSkillId } });
    return { message: 'Skill removed from profile' };
  }

  private async resolveCandidate(userId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { userId, deletedAt: null },
      select: { id: true },
    });
    if (!candidate) throw new NotFoundException('Candidate profile not found');
    return candidate;
  }

  private async ensureSkillExists(id: string) {
    const skill = await this.prisma.skill.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!skill) throw new NotFoundException('Skill not found');
    return skill;
  }

  private async ensureUniqueSlug(base: string, excludeId?: string) {
    const slug = this.slugify(base);
    const existing = await this.prisma.skill.findFirst({
      where: {
        slug,
        ...(excludeId && { NOT: { id: excludeId } }),
      },
      select: { id: true },
    });
    if (existing) {
      if (excludeId) {
        throw new ConflictException('Skill slug already in use');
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
    const allowed = new Set(['createdAt', 'updatedAt', 'name', 'slug', 'category']);
    return sortBy && allowed.has(sortBy) ? sortBy : 'name';
  }
}
