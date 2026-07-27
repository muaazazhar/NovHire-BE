export enum RoleSlug {
  ADMIN = 'admin',
  RECRUITER = 'recruiter',
  CANDIDATE = 'candidate',
}

export enum PermissionSlug {
  USERS_READ = 'users:read',
  USERS_WRITE = 'users:write',
  USERS_DELETE = 'users:delete',
  ROLES_READ = 'roles:read',
  ROLES_WRITE = 'roles:write',
  COMPANIES_READ = 'companies:read',
  COMPANIES_WRITE = 'companies:write',
  COMPANIES_DELETE = 'companies:delete',
  JOBS_READ = 'jobs:read',
  JOBS_WRITE = 'jobs:write',
  JOBS_DELETE = 'jobs:delete',
  JOBS_PUBLISH = 'jobs:publish',
  APPLICATIONS_READ = 'applications:read',
  APPLICATIONS_WRITE = 'applications:write',
  APPLICATIONS_MANAGE = 'applications:manage',
  INTERVIEWS_READ = 'interviews:read',
  INTERVIEWS_WRITE = 'interviews:write',
  CANDIDATES_READ = 'candidates:read',
  CANDIDATES_WRITE = 'candidates:write',
  MESSAGES_READ = 'messages:read',
  MESSAGES_WRITE = 'messages:write',
  REPORTS_READ = 'reports:read',
  REPORTS_WRITE = 'reports:write',
  ANALYTICS_READ = 'analytics:read',
  SETTINGS_READ = 'settings:read',
  SETTINGS_WRITE = 'settings:write',
  AUDIT_READ = 'audit:read',
  AI_USE = 'ai:use',
  DASHBOARD_READ = 'dashboard:read',
}

export enum EmailTokenType {
  EMAIL_VERIFICATION = 'EMAIL_VERIFICATION',
  PASSWORD_RESET = 'PASSWORD_RESET',
}

export const DEFAULT_ATS_STAGES = [
  { name: 'Applied', slug: 'applied', order: 1, color: '#3B82F6', isDefault: true },
  { name: 'Screening', slug: 'screening', order: 2, color: '#8B5CF6' },
  { name: 'Interview', slug: 'interview', order: 3, color: '#F59E0B' },
  { name: 'Technical', slug: 'technical', order: 4, color: '#EF4444' },
  { name: 'Offer', slug: 'offer', order: 5, color: '#10B981' },
  { name: 'Hired', slug: 'hired', order: 6, color: '#059669', isTerminal: true },
] as const;
