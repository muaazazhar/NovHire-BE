# NovaHire Backend

Production-ready ATS and hiring platform API built with NestJS, PostgreSQL, Prisma, JWT, Socket.IO, and a configurable AI layer.

## Stack

| Layer | Tech |
|-------|------|
| Framework | NestJS + TypeScript |
| Database | PostgreSQL + Prisma ORM |
| Auth | JWT + Refresh Tokens + RBAC + Permission Guards |
| Realtime | Socket.IO |
| Queues | BullMQ (opt-in via `BULLMQ_ENABLED`) |
| Docs | Swagger (`/docs`) |
| Logging | Winston |
| Deploy | Docker + Railway |

## Architecture

Clean architecture with feature-based modules, dependency injection, and SOLID boundaries.

```
src/
  common/           # guards, filters, decorators, DTOs
  config/           # env validation + configuration
  infrastructure/   # prisma, mail, storage, queue, logger
  modules/          # feature modules (auth, jobs, ai, ...)
  realtime/         # Socket.IO gateway
```

The AI module never queries the database. Controllers/services load structured data and pass DTOs into `AiService`.

## Quick start

### Prerequisites

- Node.js 20+
- Docker (recommended) or local PostgreSQL 16

### 1. Install

```bash
npm install
cp .env.example .env
```

### 2. Start infrastructure

```bash
docker compose up -d postgres redis
```

### 3. Migrate & seed

```bash
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
```

### 4. Run API

```bash
npm run start:dev
```

- API: http://localhost:3000/api/v1
- Swagger: http://localhost:3000/docs
- Health: http://localhost:3000/api/v1/health

## Seed accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@novahire.app` | `Admin123!` |
| Recruiter | `recruiter1@novahire.app` | `Password123!` |
| Candidate | `candidate1@novahire.app` | `Password123!` |

Seed volume (deterministic):

- 1 admin, 15 recruiters, 50 candidates
- 20 companies, 100 jobs, 400 applications
- 100 interviews, 100 messages, 200 notifications
- Skills, education, experience, certifications, reports, dashboard stats

## Modules

Auth, Users, Roles, Permissions, Companies, Recruiters, Candidates, Jobs, Applications, Application Stages, Interviews, Skills, Experience, Education, Certifications, Resumes, Bookmarks, Messages, Notifications, Dashboard, Reports, Analytics, Settings, Activity Logs, Audit Logs, Email Templates, AI, Health.

## ATS pipeline

Configurable per job (defaults seeded on publish):

```
Applied → Screening → Interview → Technical → Offer → Hired
```

## Auth

- `POST /api/v1/auth/register` — candidate or recruiter (returns `requiresVerification`; no tokens until verified)
- `POST /api/v1/auth/login` — requires `emailVerified`; otherwise `403 EMAIL_NOT_VERIFIED`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `POST /api/v1/auth/verify-email`
- `POST /api/v1/auth/resend-verification`
- `POST /api/v1/auth/forgot-password`
- `POST /api/v1/auth/reset-password`
- `GET  /api/v1/auth/me`

Emails are sent via **Resend** (`RESEND_API_KEY`, `RESEND_FROM`). Seeded demo accounts are verified by default.

Global JWT guard with `@Public()`, `@Roles()`, and `@RequirePermissions()`.

## AI endpoints

Provider via `AI_PROVIDER` (`mock` | `openai` | `anthropic` | `groq`):

- `POST /api/v1/ai/parse-resume`
- `POST /api/v1/ai/score-resume`
- `POST /api/v1/ai/candidate-summary`
- `POST /api/v1/ai/generate-job-description`
- `POST /api/v1/ai/generate-cover-letter`
- `POST /api/v1/ai/match-job`

## Realtime (Socket.IO)

Connect with `auth.token` or `Authorization: Bearer <jwt>`.

Rooms: `user:{userId}`

Events: `notification`, `message:new`, `message:read`, `typing`

## Environment

See `.env.example`. Required:

- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_REFRESH_SECRET`

Email (recommended):

- `RESEND_API_KEY`
- `RESEND_FROM` — default `NovaHire <onboarding@resend.dev>` until your domain is verified in Resend

Validated on boot via `class-validator`.

## Docker

Full stack:

```bash
docker compose up --build
```

API-only image:

```bash
docker build -t novahire-api .
docker run --env-file .env -p 3000:3000 novahire-api
```

## Railway

1. Create a Railway project and add PostgreSQL
2. Set env vars from `.env.example` (use Railway `DATABASE_URL`)
3. Deploy with the included `Dockerfile` / `railway.toml`
4. Run seed once: `railway run npm run prisma:seed`

Health check path: `/api/v1/health`

## Postman

Import `postman/NovaHire.postman_collection.json`.

Login requests store `accessToken` / `refreshToken` collection variables.

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run start:dev` | Watch mode |
| `npm run build` | Generate Prisma client, compile, then `prisma migrate deploy` |
| `npm run start:prod` | Apply migrations, then start the API |
| `npm run prisma:migrate` | Dev migrations |
| `npm run prisma:seed` | Seed database |
| `npm run db:reset` | Reset + migrate + seed |

## License

UNLICENSED — private project.
