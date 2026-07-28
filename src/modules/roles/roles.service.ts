import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { AssignPermissionsDto, ListRolesDto } from './dto/roles.dto';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListRolesDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.RoleWhereInput = {
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { slug: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const sortBy = this.resolveSortBy(query.sortBy);
    const sortOrder = query.sortOrder ?? 'asc';

    const [rows, total] = await Promise.all([
      this.prisma.role.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          permissions: {
            include: { permission: true },
            orderBy: { permission: { module: 'asc' } },
          },
          _count: { select: { users: true, permissions: true } },
        },
      }),
      this.prisma.role.count({ where }),
    ]);

    const data = rows.map((role) => ({
      ...role,
      permissions: role.permissions.map((rp) => rp.permission),
    }));

    return buildPaginatedResult(data, total, page, limit);
  }

  async findOne(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: {
        permissions: {
          include: { permission: true },
          orderBy: { permission: { module: 'asc' } },
        },
        _count: { select: { users: true } },
      },
    });
    if (!role) throw new NotFoundException('Role not found');

    return {
      ...role,
      permissions: role.permissions.map((rp) => rp.permission),
    };
  }

  async assignPermissions(id: string, dto: AssignPermissionsDto) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');

    const permissions = await this.prisma.permission.findMany({
      where: { id: { in: dto.permissionIds } },
    });

    if (permissions.length !== dto.permissionIds.length) {
      const found = new Set(permissions.map((p) => p.id));
      const missing = dto.permissionIds.filter((pid) => !found.has(pid));
      throw new BadRequestException(
        `Unknown permission ids: ${missing.join(', ')}`,
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      await tx.rolePermission.createMany({
        data: dto.permissionIds.map((permissionId) => ({
          roleId: id,
          permissionId,
        })),
      });
    });

    return this.findOne(id);
  }

  private resolveSortBy(sortBy?: string) {
    const allowed = new Set(['createdAt', 'updatedAt', 'name', 'slug']);
    return sortBy && allowed.has(sortBy) ? sortBy : 'name';
  }
}
