import { Injectable, ForbiddenException } from '@nestjs/common';
import {
  ApplicationStatus,
  EmploymentType,
  InterviewStatus,
  JobStatus,
  Prisma,
} from '@prisma/client';
import { RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { DashboardQueryDto } from './dto';

const FUNNEL_ORDER: ApplicationStatus[] = [
  ApplicationStatus.APPLIED,
  ApplicationStatus.SCREENING,
  ApplicationStatus.INTERVIEW,
  ApplicationStatus.TECHNICAL,
  ApplicationStatus.OFFER,
  ApplicationStatus.HIRED,
];

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(user: AuthenticatedUser, query: DashboardQueryDto) {
    switch (user.role) {
      case RoleSlug.ADMIN:
        return this.getAdminDashboard(query.period ?? 'all_time');
      case RoleSlug.RECRUITER:
        return this.getRecruiterDashboard(user.id, query.period ?? 'all_time');
      case RoleSlug.CANDIDATE:
        return this.getCandidateDashboard(user.id);
      default:
        throw new ForbiddenException('Unsupported role for dashboard');
    }
  }

  private async getAdminDashboard(period: string) {
    const now = new Date();
    const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    const upcomingFrom = now;

    const [
      storedStats,
      totalUsers,
      totalCompanies,
      totalJobs,
      publishedJobs,
      totalApplications,
      applicationsByStatusRaw,
      applicationsByMonthRaw,
      jobsByEmploymentTypeRaw,
      interviewsUpcoming,
      activeCandidates,
      activeRecruiters,
    ] = await Promise.all([
      this.prisma.dashboardStat.findMany({ where: { period } }),
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.company.count({ where: { deletedAt: null } }),
      this.prisma.job.count({ where: { deletedAt: null } }),
      this.prisma.job.count({
        where: { deletedAt: null, status: JobStatus.PUBLISHED },
      }),
      this.prisma.application.count({ where: { deletedAt: null } }),
      this.prisma.application.groupBy({
        by: ['status'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.$queryRaw<Array<{ month: Date; count: bigint }>>`
        SELECT date_trunc('month', created_at) AS month, COUNT(*)::bigint AS count
        FROM applications
        WHERE deleted_at IS NULL
          AND created_at >= ${twelveMonthsAgo}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
      this.prisma.job.groupBy({
        by: ['employmentType'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.interview.count({
        where: {
          scheduledAt: { gte: upcomingFrom },
          status: {
            in: [InterviewStatus.SCHEDULED, InterviewStatus.RESCHEDULED],
          },
        },
      }),
      this.prisma.candidate.count({ where: { deletedAt: null } }),
      this.prisma.recruiter.count({ where: { deletedAt: null } }),
    ]);

    const applicationsByStatus = this.mapStatusCounts(applicationsByStatusRaw);
    const applicationsByMonth = this.fillLast12Months(
      applicationsByMonthRaw.map((r) => ({
        month: r.month,
        count: Number(r.count),
      })),
    );
    const jobsByEmploymentType = this.mapEmploymentTypeCounts(
      jobsByEmploymentTypeRaw,
    );
    const hiringFunnel = this.buildHiringFunnel(applicationsByStatus);

    return {
      role: RoleSlug.ADMIN,
      period,
      storedStats,
      summary: {
        totalUsers,
        totalCompanies,
        totalJobs,
        publishedJobs,
        totalApplications,
        interviewsUpcoming,
        activeCandidates,
        activeRecruiters,
      },
      charts: {
        applicationsByStatus,
        applicationsByMonth,
        jobsByEmploymentType,
        hiringFunnel,
      },
    };
  }

  private async getRecruiterDashboard(userId: string, period: string) {
    const recruiter = await this.prisma.recruiter.findFirst({
      where: { userId, deletedAt: null },
      select: { id: true, companyId: true },
    });
    if (!recruiter) {
      throw new ForbiddenException('Recruiter profile not found');
    }

    const now = new Date();
    const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    const companyFilter: Prisma.JobWhereInput = {
      deletedAt: null,
      companyId: recruiter.companyId,
    };

    const [
      storedStats,
      totalJobs,
      publishedJobs,
      totalApplications,
      applicationsByStatusRaw,
      applicationsByMonthRaw,
      jobsByEmploymentTypeRaw,
      interviewsUpcoming,
      openRoles,
    ] = await Promise.all([
      this.prisma.dashboardStat.findMany({ where: { period } }),
      this.prisma.job.count({ where: companyFilter }),
      this.prisma.job.count({
        where: { ...companyFilter, status: JobStatus.PUBLISHED },
      }),
      this.prisma.application.count({
        where: {
          deletedAt: null,
          job: { companyId: recruiter.companyId, deletedAt: null },
        },
      }),
      this.prisma.application.groupBy({
        by: ['status'],
        where: {
          deletedAt: null,
          job: { companyId: recruiter.companyId, deletedAt: null },
        },
        _count: { _all: true },
      }),
      this.prisma.$queryRaw<Array<{ month: Date; count: bigint }>>`
        SELECT date_trunc('month', a.created_at) AS month, COUNT(*)::bigint AS count
        FROM applications a
        INNER JOIN jobs j ON j.id = a.job_id
        WHERE a.deleted_at IS NULL
          AND j.deleted_at IS NULL
          AND j.company_id = ${recruiter.companyId}::uuid
          AND a.created_at >= ${twelveMonthsAgo}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
      this.prisma.job.groupBy({
        by: ['employmentType'],
        where: companyFilter,
        _count: { _all: true },
      }),
      this.prisma.interview.count({
        where: {
          scheduledById: recruiter.id,
          scheduledAt: { gte: now },
          status: {
            in: [InterviewStatus.SCHEDULED, InterviewStatus.RESCHEDULED],
          },
        },
      }),
      this.prisma.job.count({
        where: { ...companyFilter, status: JobStatus.PUBLISHED },
      }),
    ]);

    const applicationsByStatus = this.mapStatusCounts(applicationsByStatusRaw);
    const applicationsByMonth = this.fillLast12Months(
      applicationsByMonthRaw.map((r) => ({
        month: r.month,
        count: Number(r.count),
      })),
    );
    const jobsByEmploymentType = this.mapEmploymentTypeCounts(
      jobsByEmploymentTypeRaw,
    );
    const hiringFunnel = this.buildHiringFunnel(applicationsByStatus);

    return {
      role: RoleSlug.RECRUITER,
      period,
      companyId: recruiter.companyId,
      storedStats,
      summary: {
        totalJobs,
        publishedJobs,
        openRoles,
        totalApplications,
        interviewsUpcoming,
      },
      charts: {
        applicationsByStatus,
        applicationsByMonth,
        jobsByEmploymentType,
        hiringFunnel,
      },
    };
  }

  private async getCandidateDashboard(userId: string) {
    const candidate = await this.prisma.candidate.findFirst({
      where: { userId, deletedAt: null },
      select: {
        id: true,
        headline: true,
        summary: true,
        location: true,
        city: true,
        country: true,
        website: true,
        linkedinUrl: true,
        githubUrl: true,
        portfolioUrl: true,
        availability: true,
        _count: {
          select: {
            skills: true,
            experiences: true,
            education: true,
            certifications: true,
            resumes: true,
          },
        },
      },
    });
    if (!candidate) {
      throw new ForbiddenException('Candidate profile not found');
    }

    const now = new Date();

    const [
      totalApplications,
      applicationsByStatusRaw,
      interviewsUpcoming,
      bookmarks,
      recentApplications,
    ] = await Promise.all([
      this.prisma.application.count({
        where: { candidateId: candidate.id, deletedAt: null },
      }),
      this.prisma.application.groupBy({
        by: ['status'],
        where: { candidateId: candidate.id, deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.interview.count({
        where: {
          candidateId: candidate.id,
          scheduledAt: { gte: now },
          status: {
            in: [InterviewStatus.SCHEDULED, InterviewStatus.RESCHEDULED],
          },
        },
      }),
      this.prisma.bookmark.count({ where: { candidateId: candidate.id } }),
      this.prisma.application.findMany({
        where: { candidateId: candidate.id, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: {
          job: {
            select: {
              id: true,
              title: true,
              slug: true,
              company: { select: { id: true, name: true, logoUrl: true } },
            },
          },
          stage: { select: { id: true, name: true, slug: true, color: true } },
        },
      }),
    ]);

    const applicationsByStatus = this.mapStatusCounts(applicationsByStatusRaw);
    const hiringFunnel = this.buildHiringFunnel(applicationsByStatus);
    const profileCompletion = this.computeProfileCompletion(candidate);

    return {
      role: RoleSlug.CANDIDATE,
      summary: {
        totalApplications,
        interviewsUpcoming,
        bookmarks,
        offers: applicationsByStatus[ApplicationStatus.OFFER] ?? 0,
        hired: applicationsByStatus[ApplicationStatus.HIRED] ?? 0,
        profileCompletion,
      },
      charts: {
        applicationsByStatus,
        hiringFunnel,
      },
      recentApplications,
    };
  }

  private computeProfileCompletion(candidate: {
    headline: string | null;
    summary: string | null;
    location: string | null;
    city: string | null;
    country: string | null;
    website: string | null;
    linkedinUrl: string | null;
    githubUrl: string | null;
    portfolioUrl: string | null;
    availability: string | null;
    _count: {
      skills: number;
      experiences: number;
      education: number;
      certifications: number;
      resumes: number;
    };
  }): number {
    const checks = [
      Boolean(candidate.headline?.trim()),
      Boolean(candidate.summary?.trim()),
      Boolean(
        candidate.location?.trim() ||
          candidate.city?.trim() ||
          candidate.country?.trim(),
      ),
      candidate._count.skills > 0,
      candidate._count.experiences > 0,
      candidate._count.education > 0,
      candidate._count.resumes > 0,
      Boolean(
        candidate.website?.trim() ||
          candidate.linkedinUrl?.trim() ||
          candidate.githubUrl?.trim() ||
          candidate.portfolioUrl?.trim(),
      ),
      Boolean(candidate.availability?.trim()),
      candidate._count.certifications > 0,
    ];
    const filled = checks.filter(Boolean).length;
    return Math.round((filled / checks.length) * 100);
  }

  private mapStatusCounts(
    rows: Array<{ status: ApplicationStatus; _count: { _all: number } }>,
  ): Record<string, number> {
    const result: Record<string, number> = {};
    for (const status of Object.values(ApplicationStatus)) {
      result[status] = 0;
    }
    for (const row of rows) {
      result[row.status] = row._count._all;
    }
    return result;
  }

  private mapEmploymentTypeCounts(
    rows: Array<{ employmentType: EmploymentType; _count: { _all: number } }>,
  ): Record<string, number> {
    const result: Record<string, number> = {};
    for (const type of Object.values(EmploymentType)) {
      result[type] = 0;
    }
    for (const row of rows) {
      result[row.employmentType] = row._count._all;
    }
    return result;
  }

  private buildHiringFunnel(byStatus: Record<string, number>) {
    return FUNNEL_ORDER.map((status) => ({
      stage: status,
      count: byStatus[status] ?? 0,
    }));
  }

  private fillLast12Months(
    rows: Array<{ month: Date; count: number }>,
  ): Array<{ month: string; count: number }> {
    const map = new Map<string, number>();
    for (const row of rows) {
      const key = this.monthKey(new Date(row.month));
      map.set(key, row.count);
    }

    const result: Array<{ month: string; count: number }> = [];
    const now = new Date();
    for (let i = 11; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const key = this.monthKey(d);
      result.push({ month: key, count: map.get(key) ?? 0 });
    }
    return result;
  }

  private monthKey(d: Date) {
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }
}
