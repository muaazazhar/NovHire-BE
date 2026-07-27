import { Injectable } from '@nestjs/common';
import { ApplicationStatus, JobStatus } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AnalyticsQueryDto } from './dto';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getPlatformAnalytics(query: AnalyticsQueryDto) {
    const range = this.resolveRange(query.from, query.to);
    const topLimit = query.limit ?? 10;

    const [
      overview,
      applicationsTimeSeries,
      jobsTimeSeries,
      usersTimeSeries,
      conversionRates,
      topSkills,
      topCompanies,
      statusBreakdown,
    ] = await Promise.all([
      this.getOverview(range, query.companyId),
      this.applicationsTimeSeries(range, query.companyId),
      this.jobsTimeSeries(range, query.companyId),
      this.usersTimeSeries(range),
      this.getConversionRates(range, query.companyId),
      this.getTopSkills(topLimit, query.companyId),
      this.getTopCompaniesByApplications(topLimit, range),
      this.getStatusBreakdown(range, query.companyId),
    ]);

    return {
      range: {
        from: range.from.toISOString(),
        to: range.to.toISOString(),
      },
      overview,
      conversionRates,
      timeSeries: {
        applications: applicationsTimeSeries,
        jobs: jobsTimeSeries,
        users: usersTimeSeries,
      },
      topSkills,
      topCompanies,
      statusBreakdown,
    };
  }

  private resolveRange(from?: string, to?: string) {
    const end = to ? new Date(to) : new Date();
    const start = from
      ? new Date(from)
      : new Date(end.getFullYear(), end.getMonth() - 11, 1);
    return { from: start, to: end };
  }

  private async getOverview(
    range: { from: Date; to: Date },
    companyId?: string,
  ) {
    const appWhere = {
      deletedAt: null as null,
      createdAt: { gte: range.from, lte: range.to },
      ...(companyId && { job: { companyId, deletedAt: null } }),
    };

    const jobWhere = {
      deletedAt: null as null,
      createdAt: { gte: range.from, lte: range.to },
      ...(companyId && { companyId }),
    };

    const [
      applications,
      hired,
      rejected,
      jobsCreated,
      jobsPublished,
      newUsers,
      newCompanies,
      interviews,
    ] = await Promise.all([
      this.prisma.application.count({ where: appWhere }),
      this.prisma.application.count({
        where: { ...appWhere, status: ApplicationStatus.HIRED },
      }),
      this.prisma.application.count({
        where: { ...appWhere, status: ApplicationStatus.REJECTED },
      }),
      this.prisma.job.count({ where: jobWhere }),
      this.prisma.job.count({
        where: { ...jobWhere, status: JobStatus.PUBLISHED },
      }),
      this.prisma.user.count({
        where: {
          deletedAt: null,
          createdAt: { gte: range.from, lte: range.to },
        },
      }),
      this.prisma.company.count({
        where: {
          deletedAt: null,
          createdAt: { gte: range.from, lte: range.to },
        },
      }),
      this.prisma.interview.count({
        where: {
          createdAt: { gte: range.from, lte: range.to },
          ...(companyId && {
            application: { job: { companyId, deletedAt: null } },
          }),
        },
      }),
    ]);

    return {
      applications,
      hired,
      rejected,
      jobsCreated,
      jobsPublished,
      newUsers,
      newCompanies,
      interviews,
    };
  }

  private async getConversionRates(
    range: { from: Date; to: Date },
    companyId?: string,
  ) {
    const where = {
      deletedAt: null as null,
      createdAt: { gte: range.from, lte: range.to },
      ...(companyId && { job: { companyId, deletedAt: null } }),
    };

    const grouped = await this.prisma.application.groupBy({
      by: ['status'],
      where,
      _count: { _all: true },
    });

    const counts: Record<string, number> = {};
    for (const status of Object.values(ApplicationStatus)) {
      counts[status] = 0;
    }
    for (const row of grouped) {
      counts[row.status] = row._count._all;
    }

    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const applied = counts[ApplicationStatus.APPLIED] ?? 0;
    const screening = counts[ApplicationStatus.SCREENING] ?? 0;
    const interview =
      (counts[ApplicationStatus.INTERVIEW] ?? 0) +
      (counts[ApplicationStatus.TECHNICAL] ?? 0);
    const offer = counts[ApplicationStatus.OFFER] ?? 0;
    const hired = counts[ApplicationStatus.HIRED] ?? 0;

    const pct = (n: number, d: number) =>
      d > 0 ? Number(((n / d) * 100).toFixed(2)) : 0;

    return {
      applyToScreen: pct(screening, Math.max(applied, total)),
      screenToInterview: pct(interview, Math.max(screening, applied, 1)),
      interviewToOffer: pct(offer, Math.max(interview, 1)),
      offerToHire: pct(hired, Math.max(offer, 1)),
      overallHireRate: pct(hired, total),
      counts,
    };
  }

  private async applicationsTimeSeries(
    range: { from: Date; to: Date },
    companyId?: string,
  ) {
    if (companyId) {
      const rows = await this.prisma.$queryRaw<
        Array<{ day: Date; count: bigint }>
      >`
        SELECT date_trunc('day', a.created_at) AS day, COUNT(*)::bigint AS count
        FROM applications a
        INNER JOIN jobs j ON j.id = a.job_id
        WHERE a.deleted_at IS NULL
          AND j.deleted_at IS NULL
          AND j.company_id = ${companyId}::uuid
          AND a.created_at >= ${range.from}
          AND a.created_at <= ${range.to}
        GROUP BY 1
        ORDER BY 1 ASC
      `;
      return this.mapDaySeries(rows);
    }

    const rows = await this.prisma.$queryRaw<
      Array<{ day: Date; count: bigint }>
    >`
      SELECT date_trunc('day', created_at) AS day, COUNT(*)::bigint AS count
      FROM applications
      WHERE deleted_at IS NULL
        AND created_at >= ${range.from}
        AND created_at <= ${range.to}
      GROUP BY 1
      ORDER BY 1 ASC
    `;
    return this.mapDaySeries(rows);
  }

  private async jobsTimeSeries(
    range: { from: Date; to: Date },
    companyId?: string,
  ) {
    if (companyId) {
      const rows = await this.prisma.$queryRaw<
        Array<{ day: Date; count: bigint }>
      >`
        SELECT date_trunc('day', created_at) AS day, COUNT(*)::bigint AS count
        FROM jobs
        WHERE deleted_at IS NULL
          AND company_id = ${companyId}::uuid
          AND created_at >= ${range.from}
          AND created_at <= ${range.to}
        GROUP BY 1
        ORDER BY 1 ASC
      `;
      return this.mapDaySeries(rows);
    }

    const rows = await this.prisma.$queryRaw<
      Array<{ day: Date; count: bigint }>
    >`
      SELECT date_trunc('day', created_at) AS day, COUNT(*)::bigint AS count
      FROM jobs
      WHERE deleted_at IS NULL
        AND created_at >= ${range.from}
        AND created_at <= ${range.to}
      GROUP BY 1
      ORDER BY 1 ASC
    `;
    return this.mapDaySeries(rows);
  }

  private async usersTimeSeries(range: { from: Date; to: Date }) {
    const rows = await this.prisma.$queryRaw<
      Array<{ day: Date; count: bigint }>
    >`
      SELECT date_trunc('day', created_at) AS day, COUNT(*)::bigint AS count
      FROM users
      WHERE deleted_at IS NULL
        AND created_at >= ${range.from}
        AND created_at <= ${range.to}
      GROUP BY 1
      ORDER BY 1 ASC
    `;
    return this.mapDaySeries(rows);
  }

  private async getTopSkills(limit: number, companyId?: string) {
    if (companyId) {
      const rows = await this.prisma.$queryRaw<
        Array<{ id: string; name: string; slug: string; count: bigint }>
      >`
        SELECT s.id, s.name, s.slug, COUNT(*)::bigint AS count
        FROM job_skills js
        INNER JOIN skills s ON s.id = js.skill_id
        INNER JOIN jobs j ON j.id = js.job_id
        WHERE j.deleted_at IS NULL
          AND j.company_id = ${companyId}::uuid
        GROUP BY s.id, s.name, s.slug
        ORDER BY count DESC
        LIMIT ${limit}
      `;
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        slug: r.slug,
        count: Number(r.count),
      }));
    }

    const rows = await this.prisma.$queryRaw<
      Array<{ id: string; name: string; slug: string; count: bigint }>
    >`
      SELECT s.id, s.name, s.slug, COUNT(*)::bigint AS count
      FROM (
        SELECT skill_id FROM job_skills
        UNION ALL
        SELECT skill_id FROM candidate_skills
      ) combined
      INNER JOIN skills s ON s.id = combined.skill_id
      GROUP BY s.id, s.name, s.slug
      ORDER BY count DESC
      LIMIT ${limit}
    `;

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      count: Number(r.count),
    }));
  }

  private async getTopCompaniesByApplications(
    limit: number,
    range: { from: Date; to: Date },
  ) {
    const rows = await this.prisma.$queryRaw<
      Array<{
        id: string;
        name: string;
        slug: string;
        applications: bigint;
        jobs: bigint;
      }>
    >`
      SELECT c.id, c.name, c.slug,
             COUNT(a.id)::bigint AS applications,
             COUNT(DISTINCT j.id)::bigint AS jobs
      FROM companies c
      INNER JOIN jobs j ON j.company_id = c.id AND j.deleted_at IS NULL
      LEFT JOIN applications a
        ON a.job_id = j.id
       AND a.deleted_at IS NULL
       AND a.created_at >= ${range.from}
       AND a.created_at <= ${range.to}
      WHERE c.deleted_at IS NULL
      GROUP BY c.id, c.name, c.slug
      ORDER BY applications DESC
      LIMIT ${limit}
    `;

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      applications: Number(r.applications),
      jobs: Number(r.jobs),
    }));
  }

  private async getStatusBreakdown(
    range: { from: Date; to: Date },
    companyId?: string,
  ) {
    const grouped = await this.prisma.application.groupBy({
      by: ['status'],
      where: {
        deletedAt: null,
        createdAt: { gte: range.from, lte: range.to },
        ...(companyId && { job: { companyId, deletedAt: null } }),
      },
      _count: { _all: true },
    });

    return grouped.map((r) => ({
      status: r.status,
      count: r._count._all,
    }));
  }

  private mapDaySeries(rows: Array<{ day: Date; count: bigint }>) {
    return rows.map((r) => ({
      date: new Date(r.day).toISOString().slice(0, 10),
      count: Number(r.count),
    }));
  }
}
