import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  CreateSystemSettingDto,
  ListSystemSettingsDto,
  UpdateSystemSettingDto,
  UpdateUserSettingDto,
} from './dto';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMySettings(userId: string) {
    const existing = await this.prisma.userSetting.findUnique({
      where: { userId },
    });
    if (existing) return existing;

    return this.prisma.userSetting.create({
      data: { userId },
    });
  }

  async updateMySettings(userId: string, dto: UpdateUserSettingDto) {
    await this.getMySettings(userId);

    return this.prisma.userSetting.update({
      where: { userId },
      data: {
        ...(dto.emailNotifications !== undefined && {
          emailNotifications: dto.emailNotifications,
        }),
        ...(dto.pushNotifications !== undefined && {
          pushNotifications: dto.pushNotifications,
        }),
        ...(dto.marketingEmails !== undefined && {
          marketingEmails: dto.marketingEmails,
        }),
        ...(dto.timezone !== undefined && { timezone: dto.timezone }),
        ...(dto.language !== undefined && { language: dto.language }),
        ...(dto.theme !== undefined && { theme: dto.theme }),
        ...(dto.preferences !== undefined && {
          preferences: dto.preferences as Prisma.InputJsonValue,
        }),
      },
    });
  }

  async listSystemSettings(query: ListSystemSettingsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.SystemSettingWhereInput = {
      ...(query.group && { group: query.group }),
      ...(query.search && {
        OR: [
          { key: { contains: query.search, mode: 'insensitive' } },
          { group: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const sortBy =
      query.sortBy && ['createdAt', 'updatedAt', 'key', 'group'].includes(query.sortBy)
        ? query.sortBy
        : 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    const [data, total] = await Promise.all([
      this.prisma.systemSetting.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.systemSetting.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async listSystemSettingsByGroup(group: string) {
    return this.prisma.systemSetting.findMany({
      where: { group },
      orderBy: { key: 'asc' },
    });
  }

  async getSystemSettingByKey(key: string) {
    const setting = await this.prisma.systemSetting.findUnique({
      where: { key },
    });
    if (!setting) throw new NotFoundException(`System setting "${key}" not found`);
    return setting;
  }

  async createSystemSetting(dto: CreateSystemSettingDto) {
    const existing = await this.prisma.systemSetting.findUnique({
      where: { key: dto.key },
    });
    if (existing) {
      throw new ConflictException(`System setting key "${dto.key}" already exists`);
    }

    return this.prisma.systemSetting.create({
      data: {
        key: dto.key,
        value: dto.value as Prisma.InputJsonValue,
        group: dto.group ?? 'general',
      },
    });
  }

  async updateSystemSetting(key: string, dto: UpdateSystemSettingDto) {
    await this.getSystemSettingByKey(key);

    if (dto.key && dto.key !== key) {
      const conflict = await this.prisma.systemSetting.findUnique({
        where: { key: dto.key },
      });
      if (conflict) {
        throw new ConflictException(`System setting key "${dto.key}" already exists`);
      }
    }

    return this.prisma.systemSetting.update({
      where: { key },
      data: {
        ...(dto.key !== undefined && { key: dto.key }),
        ...(dto.value !== undefined && {
          value: dto.value as Prisma.InputJsonValue,
        }),
        ...(dto.group !== undefined && { group: dto.group }),
      },
    });
  }

  async deleteSystemSetting(key: string) {
    await this.getSystemSettingByKey(key);
    await this.prisma.systemSetting.delete({ where: { key } });
    return { message: 'System setting deleted successfully', key };
  }
}
