ALTER TABLE "users" ADD COLUMN "is_demo" BOOLEAN NOT NULL DEFAULT false;

-- Every seeded account (admin, recruiterN, candidateN) shares a published password: make them read-only.
UPDATE "users" SET "is_demo" = true WHERE lower("email") LIKE '%@novahire.app';
