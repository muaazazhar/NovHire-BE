import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getSystemAnalytics() {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);

    const [
      totalUsers,
      activeUsers30d,
      totalCompanies,
      totalJobs,
      totalApplications,
      usersByRoleRaw,
      signupsByMonthRaw,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({
        where: {
          deletedAt: null,
          lastLoginAt: { gte: thirtyDaysAgo },
        },
      }),
      this.prisma.company.count({ where: { deletedAt: null } }),
      this.prisma.job.count({ where: { deletedAt: null } }),
      this.prisma.application.count({ where: { deletedAt: null } }),
      this.prisma.user.groupBy({
        by: ['roleId'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.$queryRaw<Array<{ month: Date; count: bigint }>>`
        SELECT date_trunc('month', created_at) AS month, COUNT(*)::bigint AS count
        FROM users
        WHERE deleted_at IS NULL
          AND created_at >= ${twelveMonthsAgo}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
    ]);

    const roleIds = usersByRoleRaw.map((r) => r.roleId);
    const roles = await this.prisma.role.findMany({
      where: { id: { in: roleIds } },
      select: { id: true, slug: true, name: true },
    });
    const roleMap = new Map(roles.map((r) => [r.id, r]));

    const usersByRole = usersByRoleRaw.map((row) => {
      const role = roleMap.get(row.roleId);
      return {
        role: role?.slug ?? role?.name ?? 'unknown',
        count: row._count._all,
      };
    });

    const signupMap = new Map<string, number>();
    for (const row of signupsByMonthRaw) {
      signupMap.set(this.monthKey(new Date(row.month)), Number(row.count));
    }

    const signupsByMonth: Array<{ month: string; count: number }> = [];
    for (let i = 11; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const key = this.monthKey(d);
      signupsByMonth.push({ month: key, count: signupMap.get(key) ?? 0 });
    }

    return {
      totalUsers,
      activeUsers30d,
      totalCompanies,
      totalJobs,
      totalApplications,
      platformUptime: 99.9,
      avgResponseTimeMs: 0,
      usersByRole,
      signupsByMonth,
    };
  }

  private monthKey(d: Date) {
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }
}
