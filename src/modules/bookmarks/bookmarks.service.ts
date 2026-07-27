import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { ListBookmarksDto } from './dto';

const BOOKMARK_INCLUDE = {
  job: {
    include: {
      company: {
        select: {
          id: true,
          name: true,
          slug: true,
          logoUrl: true,
          industry: true,
          location: true,
        },
      },
      skills: {
        include: { skill: true },
        take: 10,
      },
    },
  },
} satisfies Prisma.BookmarkInclude;

@Injectable()
export class BookmarksService {
  constructor(private readonly prisma: PrismaService) {}

  async save(userId: string, jobId: string) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, deletedAt: null },
      select: { id: true },
    });
    if (!job) throw new NotFoundException('Job not found');

    const existing = await this.prisma.bookmark.findUnique({
      where: { userId_jobId: { userId, jobId } },
    });
    if (existing) {
      throw new ConflictException('Job is already saved');
    }

    const candidate = await this.prisma.candidate.findFirst({
      where: { userId, deletedAt: null },
      select: { id: true },
    });

    return this.prisma.bookmark.create({
      data: {
        userId,
        jobId,
        candidateId: candidate?.id,
      },
      include: BOOKMARK_INCLUDE,
    });
  }

  async unsave(userId: string, jobId: string) {
    const bookmark = await this.prisma.bookmark.findUnique({
      where: { userId_jobId: { userId, jobId } },
    });
    if (!bookmark) throw new NotFoundException('Saved job not found');

    await this.prisma.bookmark.delete({
      where: { userId_jobId: { userId, jobId } },
    });

    return { message: 'Job removed from saved list' };
  }

  async findMine(userId: string, query: ListBookmarksDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.BookmarkWhereInput = {
      userId,
      job: {
        deletedAt: null,
        ...(query.search && {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { location: { contains: query.search, mode: 'insensitive' } },
            {
              company: {
                name: { contains: query.search, mode: 'insensitive' },
              },
            },
          ],
        }),
      },
    };

    const [data, total] = await Promise.all([
      this.prisma.bookmark.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: BOOKMARK_INCLUDE,
      }),
      this.prisma.bookmark.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }
}
