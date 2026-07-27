import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, SkillLevel } from '@prisma/client';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { AiService } from '../ai/ai.service';
import type { ParseResumeResult } from '../ai/providers/ai-provider.interface';
import { ListResumesDto, ParseResumeDto } from './dto';
import { ResumeTextExtractor } from './resume-text.extractor';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.txt',
  '.md',
]);

@Injectable()
export class ResumesService {
  private readonly logger = new Logger(ResumesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly textExtractor: ResumeTextExtractor,
    private readonly ai: AiService,
  ) {}

  async upload(
    userId: string,
    file: Express.Multer.File,
    options: { setPrimary?: boolean; parseAndApply?: boolean } = {},
  ) {
    if (!file) {
      throw new BadRequestException('Resume file is required');
    }

    this.validateFile(file);

    const setPrimary = options.setPrimary ?? true;
    const parseAndApply = options.parseAndApply ?? true;

    const candidate = await this.resolveCandidate(userId);
    const saved = await this.storage.saveFile(file, 'resumes');

    const existingCount = await this.prisma.resume.count({
      where: { candidateId: candidate.id, deletedAt: null },
    });
    const shouldBePrimary = setPrimary || existingCount === 0;

    const resume = await this.prisma.$transaction(async (tx) => {
      if (shouldBePrimary) {
        await tx.resume.updateMany({
          where: {
            candidateId: candidate.id,
            deletedAt: null,
            isPrimary: true,
          },
          data: { isPrimary: false },
        });
      }

      return tx.resume.create({
        data: {
          candidateId: candidate.id,
          fileName: saved.fileName,
          fileUrl: saved.fileUrl,
          fileSize: saved.fileSize,
          mimeType: saved.mimeType,
          isPrimary: shouldBePrimary,
        },
      });
    });

    if (!parseAndApply) {
      return {
        resume,
        profileUpdated: false,
        parsed: null,
        profile: null,
      };
    }

    const parsed = await this.parseAndMaybeApply(userId, resume.id, {
      applyToProfile: true,
    });

    return parsed;
  }

  async findMine(userId: string, query: ListResumesDto) {
    const candidate = await this.resolveCandidate(userId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ResumeWhereInput = {
      candidateId: candidate.id,
      deletedAt: null,
      ...(query.search && {
        fileName: { contains: query.search, mode: 'insensitive' },
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.resume.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.resume.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async setPrimary(userId: string, id: string) {
    const resume = await this.getOwnedResume(userId, id);

    await this.prisma.$transaction([
      this.prisma.resume.updateMany({
        where: {
          candidateId: resume.candidateId,
          deletedAt: null,
          isPrimary: true,
        },
        data: { isPrimary: false },
      }),
      this.prisma.resume.update({
        where: { id },
        data: { isPrimary: true },
      }),
    ]);

    return this.prisma.resume.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async remove(userId: string, id: string) {
    const resume = await this.getOwnedResume(userId, id);

    await this.prisma.resume.update({
      where: { id },
      data: { deletedAt: new Date(), isPrimary: false },
    });

    if (resume.isPrimary) {
      const nextPrimary = await this.prisma.resume.findFirst({
        where: {
          candidateId: resume.candidateId,
          deletedAt: null,
          id: { not: id },
        },
        orderBy: { createdAt: 'desc' },
      });
      if (nextPrimary) {
        await this.prisma.resume.update({
          where: { id: nextPrimary.id },
          data: { isPrimary: true },
        });
      }
    }

    return { message: 'Resume deleted successfully' };
  }

  async parse(userId: string, id: string, dto: ParseResumeDto) {
    return this.parseAndMaybeApply(userId, id, {
      applyToProfile: dto.applyToProfile ?? true,
      parsedDataOverride: dto.parsedData,
    });
  }

  private async parseAndMaybeApply(
    userId: string,
    id: string,
    options: {
      applyToProfile: boolean;
      parsedDataOverride?: Record<string, unknown>;
    },
  ) {
    const resume = await this.getOwnedResume(userId, id);
    let parsed: ParseResumeResult;

    if (options.parsedDataOverride) {
      parsed = options.parsedDataOverride as unknown as ParseResumeResult;
    } else {
      const resumeText = await this.textExtractor.extractFromStoredFile(
        resume.fileUrl,
        resume.mimeType,
      );
      parsed = await this.ai.parseResume(resumeText);
    }

    const parsedData: Prisma.InputJsonValue = {
      ...parsed,
      parsedAt: new Date().toISOString(),
      sourceFile: {
        fileName: resume.fileName,
        mimeType: resume.mimeType,
        fileSize: resume.fileSize,
      },
    } as Prisma.InputJsonValue;

    const updatedResume = await this.prisma.resume.update({
      where: { id },
      data: { parsedData },
    });

    let profile: Awaited<ReturnType<ResumesService['loadFrontendProfile']>> =
      null;
    let profileUpdated = false;

    if (options.applyToProfile) {
      profile = await this.applyParsedToProfile(
        resume.candidateId,
        userId,
        parsed,
      );
      profileUpdated = true;
      this.logger.log(
        `Applied resume ${id} parse result to candidate ${resume.candidateId}`,
      );
    }

    return {
      resume: updatedResume,
      profileUpdated,
      parsed,
      profile,
    };
  }

  private async applyParsedToProfile(
    candidateId: string,
    userId: string,
    parsed: ParseResumeResult,
  ) {
    const fullName = parsed.personalInfo?.fullName?.trim();
    const nameParts = fullName ? fullName.split(/\s+/).filter(Boolean) : [];
    const firstName = nameParts[0];
    const lastName =
      nameParts.length > 1 ? nameParts.slice(1).join(' ') : undefined;

    await this.prisma.$transaction(async (tx) => {
      const userPatch: Prisma.UserUpdateInput = {
        ...(firstName && { firstName }),
        ...(lastName && { lastName }),
        ...(parsed.personalInfo?.phone && {
          phone: parsed.personalInfo.phone,
        }),
      };
      if (Object.keys(userPatch).length > 0) {
        await tx.user.update({ where: { id: userId }, data: userPatch });
      }

      await tx.candidate.update({
        where: { id: candidateId },
        data: {
          ...(parsed.headline && { headline: parsed.headline.slice(0, 200) }),
          ...(parsed.summary && { summary: parsed.summary }),
          ...(parsed.personalInfo?.location && {
            location: parsed.personalInfo.location.slice(0, 200),
          }),
        },
      });

      if (parsed.skills?.length) {
        await this.syncSkills(tx, candidateId, parsed.skills);
      }

      if (parsed.experiences?.length) {
        await tx.experience.deleteMany({ where: { candidateId } });
        for (const item of parsed.experiences) {
          const startDate = this.parseLooseDate(item.startDate) ?? new Date();
          const endDate = this.parseLooseDate(item.endDate);
          await tx.experience.create({
            data: {
              candidateId,
              companyName: item.companyName || 'Unknown company',
              title: item.title || 'Role',
              description: item.description,
              startDate,
              endDate,
              isCurrent: !endDate,
            },
          });
        }
      }

      if (parsed.education?.length) {
        await tx.education.deleteMany({ where: { candidateId } });
        for (const item of parsed.education) {
          await tx.education.create({
            data: {
              candidateId,
              institution: item.institution || 'Unknown institution',
              degree: item.degree || 'Not specified',
              fieldOfStudy: item.field,
              startDate: this.parseLooseDate(item.startDate),
              endDate: this.parseLooseDate(item.endDate),
            },
          });
        }
      }

      if (parsed.certifications?.length) {
        await tx.certification.deleteMany({ where: { candidateId } });
        for (const name of parsed.certifications.slice(0, 20)) {
          if (!name?.trim()) continue;
          await tx.certification.create({
            data: {
              candidateId,
              name: name.trim().slice(0, 200),
              issuer: 'From resume',
            },
          });
        }
      }
    });

    return this.loadFrontendProfile(candidateId);
  }

  private async syncSkills(
    tx: Prisma.TransactionClient,
    candidateId: string,
    skillNames: string[],
  ) {
    const uniqueNames = [
      ...new Set(
        skillNames
          .map((name) => name.trim())
          .filter((name) => name.length > 1 && name.length < 80),
      ),
    ].slice(0, 30);

    await tx.candidateSkill.deleteMany({ where: { candidateId } });

    for (const name of uniqueNames) {
      const slug = this.slugify(name);
      if (!slug) continue;

      const skill = await tx.skill.upsert({
        where: { slug },
        create: { name: name.slice(0, 100), slug },
        update: {},
      });

      await tx.candidateSkill.create({
        data: {
          candidateId,
          skillId: skill.id,
          level: SkillLevel.INTERMEDIATE,
        },
      });
    }
  }

  private async loadFrontendProfile(candidateId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { id: candidateId, deletedAt: null },
      include: {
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
          orderBy: { createdAt: 'asc' },
        },
        experiences: { orderBy: { startDate: 'desc' } },
        education: { orderBy: { startDate: 'desc' } },
        certifications: { orderBy: { issueDate: 'desc' } },
        resumes: {
          where: { deletedAt: null, isPrimary: true },
          take: 1,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!candidate) return null;

    const primaryResume = candidate.resumes[0];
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

  private parseLooseDate(value?: string | null): Date | null {
    if (!value) return null;
    const trimmed = value.trim();
    if (!trimmed) return null;

    if (/^\d{4}-\d{2}$/.test(trimmed)) {
      return new Date(`${trimmed}-01T00:00:00.000Z`);
    }
    if (/^\d{4}$/.test(trimmed)) {
      return new Date(`${trimmed}-01-01T00:00:00.000Z`);
    }

    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  private slugify(text: string) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 100);
  }

  private validateFile(file: Express.Multer.File) {
    const ext = this.getExtension(file.originalname);
    const mimeOk = ALLOWED_MIME_TYPES.has(file.mimetype);
    const extOk = ALLOWED_EXTENSIONS.has(ext);

    if (!mimeOk && !extOk) {
      throw new BadRequestException(
        'Only PDF, DOC, DOCX, and TXT resume files are allowed',
      );
    }

    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new BadRequestException('Resume file must be 10MB or smaller');
    }
  }

  private getExtension(fileName: string) {
    const idx = fileName.lastIndexOf('.');
    return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
  }

  private async resolveCandidate(userId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { userId, deletedAt: null },
      select: { id: true },
    });
    if (!candidate) throw new NotFoundException('Candidate profile not found');
    return candidate;
  }

  private async getOwnedResume(userId: string, id: string) {
    const candidate = await this.resolveCandidate(userId);
    const resume = await this.prisma.resume.findFirst({
      where: { id, candidateId: candidate.id, deletedAt: null },
    });
    if (!resume) throw new NotFoundException('Resume not found');
    if (resume.candidateId !== candidate.id) {
      throw new ForbiddenException('You do not own this resume');
    }
    return resume;
  }
}
