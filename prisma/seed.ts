import { PrismaClient, EmploymentType, ExperienceLevel, ApplicationStatus, InterviewType, InterviewStatus, NotificationType, SkillLevel, MessageStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { DEFAULT_ATS_STAGES } from './constants';

const prisma = new PrismaClient();

/** Deterministic PRNG (mulberry32) for reproducible seed data */
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20240724);

function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}

function pickN<T>(arr: T[], n: number): T[] {
  const copy = [...arr];
  const out: T[] = [];
  for (let i = 0; i < n && copy.length; i++) {
    const idx = Math.floor(rand() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

function slugify(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function daysAgo(n: number) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}

function daysFromNow(n: number) {
  return new Date(Date.now() + n * 24 * 60 * 60 * 1000);
}

const FIRST_NAMES = [
  'Alex', 'Jordan', 'Taylor', 'Morgan', 'Casey', 'Riley', 'Avery', 'Quinn', 'Sam', 'Jamie',
  'Cameron', 'Drew', 'Blake', 'Reese', 'Skyler', 'Harper', 'Rowan', 'Parker', 'Finley', 'Hayden',
  'Noah', 'Emma', 'Olivia', 'Liam', 'Sophia', 'Mason', 'Isabella', 'Lucas', 'Mia', 'Ethan',
];

const LAST_NAMES = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez',
  'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin',
];

const COMPANY_NAMES = [
  'Nimbus Labs', 'Aether Systems', 'PixelForge', 'CloudHarbor', 'QuantumLeap', 'BrightPath AI',
  'Northwind Soft', 'VelvetCode', 'Horizon Digital', 'SummitWorks', 'BlueOak Tech', 'IronGate Security',
  'Lumen Analytics', 'CedarStack', 'OrbitPay', 'GreenField Health', 'Astra Mobility', 'NovaRetail',
  'PulseMedia', 'Keystone Fintech',
];

const INDUSTRIES = ['Technology', 'Finance', 'Healthcare', 'E-commerce', 'Education', 'Security', 'Media'];

const SKILL_CATALOG = [
  { name: 'TypeScript', category: 'Language' },
  { name: 'JavaScript', category: 'Language' },
  { name: 'Python', category: 'Language' },
  { name: 'Java', category: 'Language' },
  { name: 'Go', category: 'Language' },
  { name: 'React', category: 'Frontend' },
  { name: 'Next.js', category: 'Frontend' },
  { name: 'Vue.js', category: 'Frontend' },
  { name: 'Angular', category: 'Frontend' },
  { name: 'NestJS', category: 'Backend' },
  { name: 'Node.js', category: 'Backend' },
  { name: 'Express', category: 'Backend' },
  { name: 'Django', category: 'Backend' },
  { name: 'PostgreSQL', category: 'Database' },
  { name: 'MongoDB', category: 'Database' },
  { name: 'Redis', category: 'Database' },
  { name: 'Prisma', category: 'ORM' },
  { name: 'Docker', category: 'DevOps' },
  { name: 'Kubernetes', category: 'DevOps' },
  { name: 'AWS', category: 'Cloud' },
  { name: 'GCP', category: 'Cloud' },
  { name: 'GraphQL', category: 'API' },
  { name: 'REST API', category: 'API' },
  { name: 'Machine Learning', category: 'AI' },
  { name: 'System Design', category: 'Architecture' },
  { name: 'CI/CD', category: 'DevOps' },
  { name: 'Tailwind CSS', category: 'Frontend' },
  { name: 'Figma', category: 'Design' },
  { name: 'SQL', category: 'Database' },
  { name: 'Kafka', category: 'Messaging' },
];

const JOB_TITLES = [
  'Senior Backend Engineer', 'Frontend Developer', 'Full Stack Engineer', 'DevOps Engineer',
  'Product Designer', 'Data Engineer', 'ML Engineer', 'QA Automation Engineer',
  'Engineering Manager', 'Mobile Developer', 'Security Engineer', 'Cloud Architect',
  'Platform Engineer', 'Site Reliability Engineer', 'Technical Recruiter',
];

const PERMISSIONS = [
  { name: 'Read Users', slug: 'users:read', module: 'users' },
  { name: 'Write Users', slug: 'users:write', module: 'users' },
  { name: 'Delete Users', slug: 'users:delete', module: 'users' },
  { name: 'Read Roles', slug: 'roles:read', module: 'roles' },
  { name: 'Write Roles', slug: 'roles:write', module: 'roles' },
  { name: 'Read Companies', slug: 'companies:read', module: 'companies' },
  { name: 'Write Companies', slug: 'companies:write', module: 'companies' },
  { name: 'Delete Companies', slug: 'companies:delete', module: 'companies' },
  { name: 'Read Jobs', slug: 'jobs:read', module: 'jobs' },
  { name: 'Write Jobs', slug: 'jobs:write', module: 'jobs' },
  { name: 'Delete Jobs', slug: 'jobs:delete', module: 'jobs' },
  { name: 'Publish Jobs', slug: 'jobs:publish', module: 'jobs' },
  { name: 'Read Applications', slug: 'applications:read', module: 'applications' },
  { name: 'Write Applications', slug: 'applications:write', module: 'applications' },
  { name: 'Manage Applications', slug: 'applications:manage', module: 'applications' },
  { name: 'Read Interviews', slug: 'interviews:read', module: 'interviews' },
  { name: 'Write Interviews', slug: 'interviews:write', module: 'interviews' },
  { name: 'Read Candidates', slug: 'candidates:read', module: 'candidates' },
  { name: 'Write Candidates', slug: 'candidates:write', module: 'candidates' },
  { name: 'Read Messages', slug: 'messages:read', module: 'messages' },
  { name: 'Write Messages', slug: 'messages:write', module: 'messages' },
  { name: 'Read Reports', slug: 'reports:read', module: 'reports' },
  { name: 'Write Reports', slug: 'reports:write', module: 'reports' },
  { name: 'Read Analytics', slug: 'analytics:read', module: 'analytics' },
  { name: 'Read Settings', slug: 'settings:read', module: 'settings' },
  { name: 'Write Settings', slug: 'settings:write', module: 'settings' },
  { name: 'Read Audit', slug: 'audit:read', module: 'audit' },
  { name: 'Use AI', slug: 'ai:use', module: 'ai' },
  { name: 'Read Dashboard', slug: 'dashboard:read', module: 'dashboard' },
];

const STATUS_FLOW: ApplicationStatus[] = [
  'APPLIED', 'SCREENING', 'INTERVIEW', 'TECHNICAL', 'OFFER', 'HIRED', 'REJECTED', 'WITHDRAWN',
];

async function main() {
  console.log('🌱 Seeding NovaHire database (deterministic)...');

  // Clean in dependency order
  const tables = [
    'applicationStageHistory', 'interview', 'message', 'conversation', 'notification',
    'bookmark', 'application', 'applicationStage', 'jobSkill', 'job', 'resume',
    'certification', 'education', 'experience', 'candidateSkill', 'candidate',
    'recruiter', 'company', 'skill', 'refreshToken', 'emailToken', 'userSetting',
    'activityLog', 'auditLog', 'emailTemplate', 'report', 'dashboardStat',
    'systemSetting', 'rolePermission', 'user', 'permission', 'role',
  ];
  for (const table of tables) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (prisma as any)[table].deleteMany();
  }

  // Roles
  const adminRole = await prisma.role.create({
    data: { name: 'Admin', slug: 'admin', description: 'Platform administrator', isSystem: true },
  });
  const recruiterRole = await prisma.role.create({
    data: { name: 'Recruiter', slug: 'recruiter', description: 'Company recruiter', isSystem: true },
  });
  const candidateRole = await prisma.role.create({
    data: { name: 'Candidate', slug: 'candidate', description: 'Job seeker', isSystem: true },
  });

  // Permissions
  const permissions = [];
  for (const p of PERMISSIONS) {
    permissions.push(await prisma.permission.create({ data: p }));
  }

  // Assign all permissions to admin
  for (const p of permissions) {
    await prisma.rolePermission.create({ data: { roleId: adminRole.id, permissionId: p.id } });
  }

  // Recruiter permissions
  const recruiterSlugs = [
    'companies:read', 'companies:write', 'jobs:read', 'jobs:write', 'jobs:delete', 'jobs:publish',
    'applications:read', 'applications:write', 'applications:manage', 'interviews:read',
    'interviews:write', 'candidates:read', 'messages:read', 'messages:write', 'reports:read',
    'reports:write', 'analytics:read', 'ai:use', 'dashboard:read', 'settings:read', 'settings:write',
  ];
  for (const p of permissions.filter((x) => recruiterSlugs.includes(x.slug))) {
    await prisma.rolePermission.create({ data: { roleId: recruiterRole.id, permissionId: p.id } });
  }

  // Candidate permissions
  const candidateSlugs = [
    'jobs:read', 'applications:read', 'applications:write', 'interviews:read',
    'candidates:read', 'candidates:write', 'messages:read', 'messages:write',
    'ai:use', 'dashboard:read', 'settings:read', 'settings:write',
  ];
  for (const p of permissions.filter((x) => candidateSlugs.includes(x.slug))) {
    await prisma.rolePermission.create({ data: { roleId: candidateRole.id, permissionId: p.id } });
  }

  const passwordHash = await bcrypt.hash('Password123!', 10);
  const adminHash = await bcrypt.hash('Admin123!', 10);

  // 1 Admin
  const admin = await prisma.user.create({
    data: {
      email: 'admin@novahire.app',
      passwordHash: adminHash,
      isDemo: true, // published on the portfolio: read-only
      firstName: 'Nova',
      lastName: 'Admin',
      roleId: adminRole.id,
      status: 'ACTIVE',
      emailVerified: true,
      emailVerifiedAt: new Date(),
    },
  });
  await prisma.userSetting.create({ data: { userId: admin.id } });

  // Skills
  const skills = [];
  for (const s of SKILL_CATALOG) {
    skills.push(
      await prisma.skill.create({
        data: { name: s.name, slug: slugify(s.name), category: s.category },
      }),
    );
  }

  // 20 Companies
  const companies = [];
  for (let i = 0; i < 20; i++) {
    const name = COMPANY_NAMES[i];
    companies.push(
      await prisma.company.create({
        data: {
          name,
          slug: slugify(name),
          description: `${name} is a leading company in ${INDUSTRIES[i % INDUSTRIES.length]}.`,
          website: `https://${slugify(name)}.example.com`,
          industry: INDUSTRIES[i % INDUSTRIES.length],
          size: pick(['1-10', '11-50', '51-200', '201-500', '500+']),
          foundedYear: 2005 + (i % 18),
          location: pick(['San Francisco, CA', 'New York, NY', 'Austin, TX', 'London, UK', 'Berlin, DE', 'Remote']),
          city: pick(['San Francisco', 'New York', 'Austin', 'London', 'Berlin', 'Toronto']),
          country: pick(['US', 'UK', 'DE', 'CA']),
          isVerified: i < 15,
        },
      }),
    );
  }

  // 15 Recruiters
  const recruiters = [];
  for (let i = 0; i < 15; i++) {
    const firstName = FIRST_NAMES[i];
    const lastName = LAST_NAMES[i];
    const user = await prisma.user.create({
      data: {
        email: `recruiter${i + 1}@novahire.app`,
        passwordHash,
        isDemo: true, // seeded logins share a published password: read-only
        firstName,
        lastName,
        phone: `+1555000${String(i + 1).padStart(4, '0')}`,
        roleId: recruiterRole.id,
        status: 'ACTIVE',
        emailVerified: true,
        emailVerifiedAt: new Date(),
      },
    });
    await prisma.userSetting.create({ data: { userId: user.id } });
    const company = companies[i % companies.length];
    const recruiter = await prisma.recruiter.create({
      data: {
        userId: user.id,
        companyId: company.id,
        title: pick(['Talent Acquisition Lead', 'Senior Recruiter', 'HR Manager', 'People Partner']),
        bio: `${firstName} recruits top talent for ${company.name}.`,
        isPrimary: i < 20,
      },
    });
    recruiters.push({ ...recruiter, user });
  }

  // 50 Candidates
  const candidates = [];
  for (let i = 0; i < 50; i++) {
    const firstName = FIRST_NAMES[i % FIRST_NAMES.length];
    const lastName = LAST_NAMES[(i * 3) % LAST_NAMES.length];
    const user = await prisma.user.create({
      data: {
        email: `candidate${i + 1}@novahire.app`,
        passwordHash,
        isDemo: true, // seeded logins share a published password: read-only
        firstName,
        lastName,
        phone: `+1555100${String(i + 1).padStart(4, '0')}`,
        roleId: candidateRole.id,
        status: 'ACTIVE',
        emailVerified: true,
        emailVerifiedAt: new Date(),
      },
    });
    await prisma.userSetting.create({ data: { userId: user.id } });
    const candidate = await prisma.candidate.create({
      data: {
        userId: user.id,
        headline: pick([
          'Full Stack Engineer', 'Backend Specialist', 'Frontend Developer',
          'DevOps Engineer', 'Product Designer', 'Data Scientist',
        ]),
        summary: `Experienced professional passionate about building great products. Open to remote opportunities.`,
        location: pick(['Remote', 'New York, NY', 'San Francisco, CA', 'Austin, TX', 'London, UK']),
        city: pick(['New York', 'San Francisco', 'Austin', 'London', 'Berlin']),
        country: pick(['US', 'UK', 'DE', 'CA']),
        linkedinUrl: `https://linkedin.com/in/${slugify(firstName + lastName)}`,
        githubUrl: `https://github.com/${slugify(firstName)}`,
        portfolioUrl: i % 3 === 0 ? `https://${slugify(firstName)}.dev` : null,
        desiredSalary: 80000 + Math.floor(rand() * 120000),
        isOpenToWork: i % 10 !== 0,
        profileScore: 40 + Math.floor(rand() * 60),
      },
    });

    // Skills (3-6 per candidate)
    for (const skill of pickN(skills, 3 + Math.floor(rand() * 4))) {
      await prisma.candidateSkill.create({
        data: {
          candidateId: candidate.id,
          skillId: skill.id,
          level: pick([SkillLevel.BEGINNER, SkillLevel.INTERMEDIATE, SkillLevel.ADVANCED, SkillLevel.EXPERT]),
          yearsOfExp: 1 + Math.floor(rand() * 8),
        },
      });
    }

    // Experience (1-3)
    const expCount = 1 + Math.floor(rand() * 3);
    for (let e = 0; e < expCount; e++) {
      await prisma.experience.create({
        data: {
          candidateId: candidate.id,
          companyName: pick(COMPANY_NAMES),
          title: pick(JOB_TITLES),
          location: pick(['Remote', 'Onsite', 'Hybrid']),
          description: 'Delivered high-impact features and collaborated across teams.',
          startDate: daysAgo(365 * (e + 2)),
          endDate: e === 0 ? null : daysAgo(365 * (e + 1)),
          isCurrent: e === 0,
        },
      });
    }

    // Education
    await prisma.education.create({
      data: {
        candidateId: candidate.id,
        institution: pick(['MIT', 'Stanford', 'UC Berkeley', 'Carnegie Mellon', 'Georgia Tech', 'University of Toronto']),
        degree: pick(['BS', 'MS', 'BA', 'MBA']),
        fieldOfStudy: pick(['Computer Science', 'Software Engineering', 'Information Systems', 'Data Science']),
        startDate: daysAgo(365 * 6),
        endDate: daysAgo(365 * 2),
        grade: pick(['3.5', '3.7', '3.9', '4.0']),
      },
    });

    // Certifications (0-2)
    if (i % 2 === 0) {
      await prisma.certification.create({
        data: {
          candidateId: candidate.id,
          name: pick(['AWS Solutions Architect', 'Google Cloud Professional', 'CKA', 'PMP']),
          issuer: pick(['Amazon', 'Google', 'CNCF', 'PMI']),
          issueDate: daysAgo(200 + Math.floor(rand() * 400)),
          credentialId: `CERT-${1000 + i}`,
        },
      });
    }

    // Resume
    await prisma.resume.create({
      data: {
        candidateId: candidate.id,
        fileName: `${slugify(firstName)}-resume.pdf`,
        fileUrl: `/uploads/resumes/seed-${i + 1}.pdf`,
        fileSize: 120000 + Math.floor(rand() * 200000),
        mimeType: 'application/pdf',
        isPrimary: true,
        score: 50 + Math.floor(rand() * 50),
        parsedData: {
          skills: pickN(SKILL_CATALOG, 4).map((s) => s.name),
          yearsExperience: 2 + Math.floor(rand() * 10),
        },
      },
    });

    candidates.push({ ...candidate, user });
  }

  // 100 Jobs
  const employmentTypes: EmploymentType[] = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'FREELANCE'];
  const experienceLevels: ExperienceLevel[] = ['ENTRY', 'JUNIOR', 'MID', 'SENIOR', 'LEAD', 'EXECUTIVE'];
  const jobs = [];

  for (let i = 0; i < 100; i++) {
    const recruiter = recruiters[i % recruiters.length];
    const company = companies.find((c) => c.id === recruiter.companyId)!;
    const title = JOB_TITLES[i % JOB_TITLES.length];
    const slug = `${slugify(title)}-${i + 1}`;
    const status = i < 80 ? 'PUBLISHED' : i < 90 ? 'DRAFT' : 'CLOSED';

    const job = await prisma.job.create({
      data: {
        companyId: company.id,
        postedById: recruiter.id,
        title,
        slug,
        description: `We are hiring a ${title} at ${company.name}. Join our team to build products that matter.`,
        requirements: '3+ years experience, strong communication, solid CS fundamentals.',
        responsibilities: 'Design, build, and ship features. Collaborate with product and design.',
        benefits: 'Health insurance, equity, remote-friendly, learning budget.',
        employmentType: employmentTypes[i % employmentTypes.length],
        experienceLevel: experienceLevels[i % experienceLevels.length],
        location: company.location,
        city: company.city,
        country: company.country,
        isRemote: i % 3 === 0,
        salaryMin: 70000 + (i % 10) * 10000,
        salaryMax: 120000 + (i % 10) * 15000,
        status,
        openings: 1 + (i % 3),
        publishedAt: status === 'PUBLISHED' ? daysAgo(i % 60) : null,
        viewCount: Math.floor(rand() * 500),
      },
    });

    // Job skills
    for (const skill of pickN(skills, 3 + (i % 3))) {
      await prisma.jobSkill.create({
        data: { jobId: job.id, skillId: skill.id, isRequired: rand() > 0.3 },
      });
    }

    // ATS stages for published/closed jobs
    const stages = [];
    if (status !== 'DRAFT') {
      for (const stage of DEFAULT_ATS_STAGES) {
        stages.push(
          await prisma.applicationStage.create({
            data: {
              jobId: job.id,
              name: stage.name,
              slug: stage.slug,
              order: stage.order,
              color: stage.color,
              isDefault: 'isDefault' in stage ? !!stage.isDefault : false,
              isTerminal: 'isTerminal' in stage ? !!stage.isTerminal : false,
            },
          }),
        );
      }
    }

    jobs.push({ job, stages, recruiter });
  }

  // 400 Applications
  const applications = [];
  const usedPairs = new Set<string>();
  let appCount = 0;
  let attempts = 0;

  while (appCount < 400 && attempts < 5000) {
    attempts++;
    const candidate = pick(candidates);
    const jobEntry = pick(jobs.filter((j) => j.stages.length > 0));
    const key = `${candidate.id}:${jobEntry.job.id}`;
    if (usedPairs.has(key)) continue;
    usedPairs.add(key);

    const status = STATUS_FLOW[appCount % STATUS_FLOW.length];
    const stageSlugMap: Record<string, string> = {
      APPLIED: 'applied',
      SCREENING: 'screening',
      INTERVIEW: 'interview',
      TECHNICAL: 'technical',
      OFFER: 'offer',
      HIRED: 'hired',
      REJECTED: 'screening',
      WITHDRAWN: 'applied',
    };
    const stage = jobEntry.stages.find((s) => s.slug === stageSlugMap[status]) || jobEntry.stages[0];

    const application = await prisma.application.create({
      data: {
        jobId: jobEntry.job.id,
        candidateId: candidate.id,
        stageId: stage.id,
        status,
        coverLetter: `I am excited to apply for the ${jobEntry.job.title} role.`,
        resumeUrl: `/uploads/resumes/seed-app-${appCount}.pdf`,
        matchScore: 40 + Math.floor(rand() * 60),
        aiSummary: 'Strong overlap with required skills and experience level.',
        source: pick(['web', 'referral', 'linkedin', 'agency']),
        createdAt: daysAgo(Math.floor(rand() * 90)),
        hiredAt: status === 'HIRED' ? daysAgo(Math.floor(rand() * 20)) : null,
        rejectedAt: status === 'REJECTED' ? daysAgo(Math.floor(rand() * 30)) : null,
        withdrawnAt: status === 'WITHDRAWN' ? daysAgo(Math.floor(rand() * 15)) : null,
      },
    });

    await prisma.applicationStageHistory.create({
      data: {
        applicationId: application.id,
        toStageId: stage.id,
        toStatus: status,
        changedById: jobEntry.recruiter.userId,
        note: 'Initial application',
      },
    });

    await prisma.job.update({
      where: { id: jobEntry.job.id },
      data: { applicationCount: { increment: 1 } },
    });

    applications.push({ application, jobEntry, candidate });
    appCount++;
  }

  // 100 Interviews
  for (let i = 0; i < 100; i++) {
    const app = applications[i % applications.length];
    const status: InterviewStatus =
      i % 5 === 0 ? 'COMPLETED' : i % 7 === 0 ? 'CANCELLED' : 'SCHEDULED';
    await prisma.interview.create({
      data: {
        applicationId: app.application.id,
        candidateId: app.candidate.id,
        scheduledById: app.jobEntry.recruiter.id,
        title: `${app.jobEntry.job.title} Interview`,
        type: pick([
          InterviewType.PHONE,
          InterviewType.VIDEO,
          InterviewType.ONSITE,
          InterviewType.TECHNICAL,
          InterviewType.HR,
          InterviewType.FINAL,
        ]),
        status,
        scheduledAt: status === 'SCHEDULED' ? daysFromNow(1 + (i % 21)) : daysAgo(1 + (i % 30)),
        durationMins: pick([30, 45, 60, 90]),
        meetingUrl: 'https://meet.novahire.app/' + slugify(`interview-${i}`),
        notes: 'Prepare system design discussion.',
        feedback: status === 'COMPLETED' ? 'Strong technical skills, good culture fit.' : null,
        rating: status === 'COMPLETED' ? 3 + Math.floor(rand() * 3) : null,
        completedAt: status === 'COMPLETED' ? daysAgo(i % 20) : null,
        cancelledAt: status === 'CANCELLED' ? daysAgo(i % 10) : null,
      },
    });
  }

  // 100 Messages / conversations
  for (let i = 0; i < 50; i++) {
    const recruiter = recruiters[i % recruiters.length];
    const candidate = candidates[i % candidates.length];
    const p1 = recruiter.userId < candidate.userId ? recruiter.userId : candidate.userId;
    const p2 = recruiter.userId < candidate.userId ? candidate.userId : recruiter.userId;

    let conversation = await prisma.conversation.findUnique({
      where: { participant1Id_participant2Id: { participant1Id: p1, participant2Id: p2 } },
    });
    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: { participant1Id: p1, participant2Id: p2, lastMessageAt: new Date() },
      });
    }

    for (let m = 0; m < 2; m++) {
      const senderId = m === 0 ? recruiter.userId : candidate.userId;
      const receiverId = m === 0 ? candidate.userId : recruiter.userId;
      await prisma.message.create({
        data: {
          conversationId: conversation.id,
          senderId,
          receiverId,
          body:
            m === 0
              ? `Hi! Thanks for applying. Are you available for a quick chat?`
              : `Yes, I'd love to discuss the opportunity. Looking forward to it!`,
          status: MessageStatus.READ,
          readAt: new Date(),
          createdAt: daysAgo(Math.floor(rand() * 14)),
        },
      });
    }
  }

  // 200 Notifications
  const notifTypes: NotificationType[] = [
    'APPLICATION_UPDATE', 'INTERVIEW_SCHEDULED', 'INTERVIEW_REMINDER',
    'MESSAGE', 'JOB_MATCH', 'SYSTEM', 'OFFER', 'STAGE_CHANGE',
  ];
  for (let i = 0; i < 200; i++) {
    const user = i % 3 === 0 ? recruiters[i % recruiters.length].user : candidates[i % candidates.length].user;
    await prisma.notification.create({
      data: {
        userId: user.id,
        type: notifTypes[i % notifTypes.length],
        title: pick([
          'Application update',
          'Interview scheduled',
          'New message',
          'Job match found',
          'Offer extended',
        ]),
        body: 'You have a new update on NovaHire. Open the app to review details.',
        data: { seedIndex: i },
        isRead: i % 3 === 0,
        readAt: i % 3 === 0 ? daysAgo(i % 10) : null,
        createdAt: daysAgo(Math.floor(rand() * 30)),
      },
    });
  }

  // Bookmarks
  for (let i = 0; i < 80; i++) {
    const candidate = candidates[i % candidates.length];
    const job = jobs[i % jobs.length].job;
    try {
      await prisma.bookmark.create({
        data: {
          userId: candidate.userId,
          jobId: job.id,
          candidateId: candidate.id,
        },
      });
    } catch {
      // unique constraint skip
    }
  }

  // Email templates
  const templates = [
    {
      name: 'Welcome Email',
      slug: 'welcome',
      subject: 'Welcome to NovaHire, {{firstName}}!',
      bodyHtml: '<p>Hi {{firstName}},</p><p>Welcome to NovaHire.</p>',
      bodyText: 'Hi {{firstName}}, Welcome to NovaHire.',
      variables: ['firstName'],
    },
    {
      name: 'Email Verification',
      slug: 'email-verification',
      subject: 'Verify your email',
      bodyHtml: '<p>Click <a href="{{link}}">here</a> to verify.</p>',
      bodyText: 'Verify: {{link}}',
      variables: ['link'],
    },
    {
      name: 'Password Reset',
      slug: 'password-reset',
      subject: 'Reset your password',
      bodyHtml: '<p>Reset link: <a href="{{link}}">{{link}}</a></p>',
      bodyText: 'Reset: {{link}}',
      variables: ['link'],
    },
    {
      name: 'Interview Invitation',
      slug: 'interview-invitation',
      subject: 'Interview for {{jobTitle}}',
      bodyHtml: '<p>You are invited to interview for {{jobTitle}} on {{scheduledAt}}.</p>',
      bodyText: 'Interview for {{jobTitle}} on {{scheduledAt}}.',
      variables: ['jobTitle', 'scheduledAt'],
    },
    {
      name: 'Application Received',
      slug: 'application-received',
      subject: 'We received your application',
      bodyHtml: '<p>Thanks for applying to {{jobTitle}} at {{companyName}}.</p>',
      bodyText: 'Thanks for applying to {{jobTitle}} at {{companyName}}.',
      variables: ['jobTitle', 'companyName'],
    },
  ];
  for (const t of templates) {
    await prisma.emailTemplate.create({
      data: {
        name: t.name,
        slug: t.slug,
        subject: t.subject,
        bodyHtml: t.bodyHtml,
        bodyText: t.bodyText,
        variables: t.variables,
        isActive: true,
      },
    });
  }

  // System settings
  await prisma.systemSetting.createMany({
    data: [
      { key: 'platform.name', value: 'NovaHire', group: 'general' },
      { key: 'platform.support_email', value: 'support@novahire.app', group: 'general' },
      { key: 'ats.default_stages', value: DEFAULT_ATS_STAGES, group: 'ats' },
      { key: 'ai.enabled', value: true, group: 'ai' },
      { key: 'uploads.max_mb', value: 10, group: 'uploads' },
    ],
  });

  // Dashboard stats
  const totalUsers = 1 + 15 + 50;
  const publishedJobs = jobs.filter((j) => j.job.status === 'PUBLISHED').length;
  await prisma.dashboardStat.createMany({
    data: [
      { key: 'users.total', label: 'Total Users', value: totalUsers, previous: totalUsers - 5, period: 'all_time' },
      { key: 'candidates.total', label: 'Candidates', value: 50, previous: 45, period: 'all_time' },
      { key: 'recruiters.total', label: 'Recruiters', value: 15, previous: 12, period: 'all_time' },
      { key: 'companies.total', label: 'Companies', value: 20, previous: 18, period: 'all_time' },
      { key: 'jobs.published', label: 'Published Jobs', value: publishedJobs, previous: publishedJobs - 8, period: 'all_time' },
      { key: 'applications.total', label: 'Applications', value: 400, previous: 350, period: 'all_time' },
      { key: 'interviews.total', label: 'Interviews', value: 100, previous: 80, period: 'all_time' },
      { key: 'hires.total', label: 'Hires', value: applications.filter((a) => a.application.status === 'HIRED').length, previous: 10, period: 'all_time' },
      { key: 'messages.total', label: 'Messages', value: 100, previous: 70, period: 'all_time' },
      { key: 'notifications.total', label: 'Notifications', value: 200, previous: 150, period: 'all_time' },
    ],
  });

  // Sample reports for charts
  const statusCounts: Record<string, number> = {};
  for (const a of applications) {
    statusCounts[a.application.status] = (statusCounts[a.application.status] || 0) + 1;
  }

  await prisma.report.create({
    data: {
      name: 'Hiring Funnel Snapshot',
      type: 'hiring_funnel',
      description: 'Seed hiring funnel across all jobs',
      filters: { period: 'all_time' },
      data: {
        funnel: STATUS_FLOW.filter((s) => !['REJECTED', 'WITHDRAWN'].includes(s)).map((s) => ({
          stage: s,
          count: statusCounts[s] || 0,
        })),
        rejected: statusCounts['REJECTED'] || 0,
        withdrawn: statusCounts['WITHDRAWN'] || 0,
      },
      generatedBy: admin.id,
    },
  });

  await prisma.report.create({
    data: {
      name: 'Applications Summary',
      type: 'applications_summary',
      description: 'Applications by status',
      data: { byStatus: statusCounts, total: 400 },
      generatedBy: admin.id,
    },
  });

  await prisma.report.create({
    data: {
      name: 'Jobs Performance',
      type: 'jobs_performance',
      description: 'Top jobs by applications',
      data: {
        topJobs: jobs.slice(0, 10).map(({ job }) => ({
          id: job.id,
          title: job.title,
          applicationCount: job.applicationCount,
          viewCount: job.viewCount,
        })),
      },
      generatedBy: admin.id,
    },
  });

  // Activity + audit samples
  await prisma.activityLog.create({
    data: {
      userId: admin.id,
      action: 'LOGIN',
      module: 'auth',
      metadata: { seed: true },
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: 'SEED',
      entityType: 'Database',
      newValues: { seededAt: new Date().toISOString() },
    },
  });

  console.log('✅ Seed complete');
  console.log('────────────────────────────────────');
  console.log('Admin:      admin@novahire.app / Admin123!');
  console.log('Recruiter:  recruiter1@novahire.app / Password123!');
  console.log('Candidate:  candidate1@novahire.app / Password123!');
  console.log('────────────────────────────────────');
  console.log(`Users: ${totalUsers} | Companies: 20 | Jobs: 100 | Applications: ${applications.length}`);
  console.log(`Interviews: 100 | Messages: 100 | Notifications: 200 | Skills: ${skills.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
