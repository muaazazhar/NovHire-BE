import { Injectable } from '@nestjs/common';
import { ActivityAction, Prisma } from '@prisma/client';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { ListActivityLogsDto, LogActivityDto } from './dto';

export type LogActivityInput = {
  userId?: string | null;
  action: ActivityAction;
  module: string;
  resource?: string | null;
  resourceId?: string | null;
  metadata?: Record<string, unknown> | Prisma.InputJsonValue | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};

@Injectable()
export class ActivityLogsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Internal helper for other modules to record user activity.
   */
  async logActivity(input: LogActivityInput | LogActivityDto) {
    return this.prisma.activityLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        module: input.module,
        resource: input.resource ?? null,
        resourceId: input.resourceId ?? null,
        metadata: (input.metadata ?? Prisma.JsonNull) as Prisma.InputJsonValue,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  }

  async findAll(query: ListActivityLogsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where = this.buildWhere(query);

    const sortBy =
      query.sortBy && ['createdAt', 'action', 'module'].includes(query.sortBy)
        ? query.sortBy
        : 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    const [data, total] = await Promise.all([
      this.prisma.activityLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      }),
      this.prisma.activityLog.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async findMyActivity(userId: string, query: ListActivityLogsDto) {
    return this.findAll({ ...query, userId });
  }

  private buildWhere(query: ListActivityLogsDto): Prisma.ActivityLogWhereInput {
    const createdAt: Prisma.DateTimeFilter | undefined =
      query.from || query.to
        ? {
            ...(query.from && { gte: new Date(query.from) }),
            ...(query.to && { lte: new Date(query.to) }),
          }
        : undefined;

    return {
      ...(query.userId && { userId: query.userId }),
      ...(query.module && { module: query.module }),
      ...(query.action && { action: query.action }),
      ...(createdAt && { createdAt }),
      ...(query.search && {
        OR: [
          { module: { contains: query.search, mode: 'insensitive' } },
          { resource: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };
  }
}
