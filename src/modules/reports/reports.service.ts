import { Injectable, NotFoundException } from '@nestjs/common';
import { ApplicationStatus, JobStatus, Prisma } from '@prisma/client';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  GenerateReportDto,
  ListReportsDto,
  ReportFiltersDto,
  ReportType,
} from './dto';

const FUNNEL_ORDER: ApplicationStatus[] = [
  ApplicationStatus.APPLIED,
  ApplicationStatus.SCREENING,
  ApplicationStatus.INTERVIEW,
  ApplicationStatus.TECHNICAL,
  ApplicationStatus.OFFER,
  ApplicationStatus.HIRED,
];

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async generate(userId: string, dto: GenerateReportDto) {
    const data = await this.buildReportData(dto.type, dto.filters);

    const report = await this.prisma.report.create({
      data: {
        name: dto.name,
        type: dto.type,
        description: dto.description,
        filters: (dto.filters ?? {}) as Prisma.InputJsonValue,
        data: data as Prisma.InputJsonValue,
        generatedBy: userId,
      },
    });

    return report;
  }

  async findAll(query: ListReportsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ReportWhereInput = {
      ...(query.type && { type: query.type }),
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const sortBy =
      query.sortBy && ['createdAt', 'updatedAt', 'name', 'type'].includes(query.sortBy)
        ? query.sortBy
        : 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    const [data, total] = await Promise.all([
      this.prisma.report.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      this.prisma.report.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async findOne(id: string) {
    const report = await this.prisma.report.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('Report not found');
    return report;
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.report.delete({ where: { id } });
    return { message: 'Report deleted successfully', id };
  }

  private async buildReportData(
    type: ReportType,
    filters?: ReportFiltersDto,
  ): Promise<Record<string, unknown>> {
    switch (type) {
      case ReportType.HIRING_FUNNEL:
        return this.hiringFunnelReport(filters);
      case ReportType.APPLICATIONS_SUMMARY:
        return this.applicationsSummaryReport(filters);
      case ReportType.JOBS_PERFORMANCE:
        return this.jobsPerformanceReport(filters);
      default:
        return {};
    }
  }

  private applicationWhere(filters?: ReportFiltersDto): Prisma.ApplicationWhereInput {
    const createdAt =
      filters?.from || filters?.to
        ? {
            ...(filters.from && { gte: new Date(filters.from) }),
            ...(filters.to && { lte: new Date(filters.to) }),
          }
        : undefined;

    return {
      deletedAt: null,
      ...(filters?.jobId && { jobId: filters.jobId }),
      ...(createdAt && { createdAt }),
      ...(filters?.companyId && {
        job: { companyId: filters.companyId, deletedAt: null },
      }),
    };
  }

  private async hiringFunnelReport(filters?: ReportFiltersDto) {
    const where = this.applicationWhere(filters);
    const grouped = await this.prisma.application.groupBy({
      by: ['status'],
      where,
      _count: { _all: true },
    });

    const byStatus: Record<string, number> = {};
    for (const status of Object.values(ApplicationStatus)) {
      byStatus[status] = 0;
    }
    for (const row of grouped) {
      byStatus[row.status] = row._count._all;
    }

    const funnel = FUNNEL_ORDER.map((stage, index) => {
      const count = byStatus[stage] ?? 0;
      const previous = index === 0 ? count : (byStatus[FUNNEL_ORDER[index - 1]] ?? 0);
      const conversionRate =
        previous > 0 ? Number(((count / previous) * 100).toFixed(2)) : 0;
      return { stage, count, conversionRate };
    });

    const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
    const hired = byStatus[ApplicationStatus.HIRED] ?? 0;

    return {
      generatedAt: new Date().toISOString(),
      filters: filters ?? {},
      totalApplications: total,
      hireRate: total > 0 ? Number(((hired / total) * 100).toFixed(2)) : 0,
      funnel,
      byStatus,
    };
  }

  private async applicationsSummaryReport(filters?: ReportFiltersDto) {
    const where = this.applicationWhere(filters);

    const [total, byStatus, bySource, avgMatch] = await Promise.all([
      this.prisma.application.count({ where }),
      this.prisma.application.groupBy({
        by: ['status'],
        where,
        _count: { _all: true },
      }),
      this.prisma.application.groupBy({
        by: ['source'],
        where,
        _count: { _all: true },
      }),
      this.prisma.application.aggregate({
        where: { ...where, matchScore: { not: null } },
        _avg: { matchScore: true },
      }),
    ]);

    return {
      generatedAt: new Date().toISOString(),
      filters: filters ?? {},
      total,
      averageMatchScore: avgMatch._avg.matchScore
        ? Number(avgMatch._avg.matchScore.toFixed(2))
        : null,
      byStatus: byStatus.map((r) => ({
        status: r.status,
        count: r._count._all,
      })),
      bySource: bySource.map((r) => ({
        source: r.source ?? 'unknown',
        count: r._count._all,
      })),
    };
  }

  private async jobsPerformanceReport(filters?: ReportFiltersDto) {
    const createdAt =
      filters?.from || filters?.to
        ? {
            ...(filters.from && { gte: new Date(filters.from) }),
            ...(filters.to && { lte: new Date(filters.to) }),
          }
        : undefined;

    const where: Prisma.JobWhereInput = {
      deletedAt: null,
      ...(filters?.companyId && { companyId: filters.companyId }),
      ...(filters?.jobId && { id: filters.jobId }),
      ...(createdAt && { createdAt }),
    };

    const jobs = await this.prisma.job.findMany({
      where,
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        employmentType: true,
        applicationCount: true,
        viewCount: true,
        openings: true,
        publishedAt: true,
        company: { select: { id: true, name: true } },
        _count: {
          select: {
            applications: { where: { deletedAt: null } },
          },
        },
      },
      orderBy: { applicationCount: 'desc' },
      take: 100,
    });

    const performance = jobs.map((job) => {
      const applications = job._count.applications;
      const views = job.viewCount;
      return {
        id: job.id,
        title: job.title,
        slug: job.slug,
        status: job.status,
        employmentType: job.employmentType,
        company: job.company,
        openings: job.openings,
        views,
        applications,
        applicationRate:
          views > 0 ? Number(((applications / views) * 100).toFixed(2)) : 0,
        publishedAt: job.publishedAt,
      };
    });

    const published = jobs.filter((j) => j.status === JobStatus.PUBLISHED).length;

    return {
      generatedAt: new Date().toISOString(),
      filters: filters ?? {},
      summary: {
        totalJobs: jobs.length,
        publishedJobs: published,
        totalApplications: performance.reduce((s, j) => s + j.applications, 0),
        totalViews: performance.reduce((s, j) => s + j.views, 0),
      },
      jobs: performance,
    };
  }
}
