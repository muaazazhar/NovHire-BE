import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { ListPermissionsDto } from './dto/permissions.dto';

@Injectable()
export class PermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListPermissionsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.PermissionWhereInput = {
      ...(query.module && { module: query.module }),
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
          { module: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const sortBy = this.resolveSortBy(query.sortBy);
    const sortOrder = query.sortOrder ?? 'asc';

    const [data, total] = await Promise.all([
      this.prisma.permission.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ module: 'asc' }, { [sortBy]: sortOrder }],
      }),
      this.prisma.permission.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  private resolveSortBy(sortBy?: string) {
    const allowed = new Set(['createdAt', 'name', 'slug', 'module']);
    return sortBy && allowed.has(sortBy) ? sortBy : 'name';
  }
}
