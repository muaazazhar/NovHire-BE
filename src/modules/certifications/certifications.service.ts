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
  CreateCertificationDto,
  ListCertificationsDto,
  UpdateCertificationDto,
} from './dto';

@Injectable()
export class CertificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findMine(userId: string, query: ListCertificationsDto) {
    const candidate = await this.resolveCandidate(userId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.CertificationWhereInput = {
      candidateId: candidate.id,
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { issuer: { contains: query.search, mode: 'insensitive' } },
          { credentialId: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.certification.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ issueDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.certification.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async create(userId: string, dto: CreateCertificationDto) {
    const candidate = await this.resolveCandidate(userId);
    this.validateDates(dto.issueDate, dto.expiryDate);

    return this.prisma.certification.create({
      data: {
        candidateId: candidate.id,
        name: dto.name.trim(),
        issuer: dto.issuer.trim(),
        credentialId: dto.credentialId?.trim(),
        credentialUrl: dto.credentialUrl,
        issueDate: dto.issueDate ? new Date(dto.issueDate) : null,
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateCertificationDto) {
    const certification = await this.getOwnedCertification(userId, id);

    const issueDate =
      dto.issueDate !== undefined
        ? dto.issueDate
        : certification.issueDate?.toISOString();
    const expiryDate =
      dto.expiryDate !== undefined
        ? dto.expiryDate
        : certification.expiryDate?.toISOString();

    this.validateDates(issueDate ?? undefined, expiryDate ?? undefined);

    return this.prisma.certification.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name.trim() }),
        ...(dto.issuer !== undefined && { issuer: dto.issuer.trim() }),
        ...(dto.credentialId !== undefined && {
          credentialId: dto.credentialId?.trim(),
        }),
        ...(dto.credentialUrl !== undefined && {
          credentialUrl: dto.credentialUrl,
        }),
        ...(dto.issueDate !== undefined && {
          issueDate: dto.issueDate ? new Date(dto.issueDate) : null,
        }),
        ...(dto.expiryDate !== undefined && {
          expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
        }),
      },
    });
  }

  async remove(userId: string, id: string) {
    await this.getOwnedCertification(userId, id);
    await this.prisma.certification.delete({ where: { id } });
    return { message: 'Certification deleted successfully' };
  }

  private async resolveCandidate(userId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { userId, deletedAt: null },
      select: { id: true },
    });
    if (!candidate) throw new NotFoundException('Candidate profile not found');
    return candidate;
  }

  private async getOwnedCertification(userId: string, id: string) {
    const candidate = await this.resolveCandidate(userId);
    const certification = await this.prisma.certification.findFirst({
      where: { id, candidateId: candidate.id },
    });
    if (!certification) throw new NotFoundException('Certification not found');
    if (certification.candidateId !== candidate.id) {
      throw new ForbiddenException('You do not own this certification');
    }
    return certification;
  }

  private validateDates(
    issueDate?: string | Date | null,
    expiryDate?: string | Date | null,
  ) {
    if (!issueDate || !expiryDate) return;

    const issue = new Date(issueDate);
    const expiry = new Date(expiryDate);

    if (Number.isNaN(issue.getTime())) {
      throw new BadRequestException('Invalid issue date');
    }
    if (Number.isNaN(expiry.getTime())) {
      throw new BadRequestException('Invalid expiry date');
    }
    if (expiry < issue) {
      throw new BadRequestException('Expiry date must be after issue date');
    }
  }
}
