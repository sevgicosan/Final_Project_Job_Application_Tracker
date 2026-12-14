UPDATE "Application" SET status = 'INTERVIEW' WHERE status::text = 'FIRST_INTERVIEW';

CREATE TYPE "ApplicationStatus_new" AS ENUM ('PRE_APPLICATION', 'APPLIED', 'INITIAL_CALL', 'INTERVIEW', 'OFFER', 'REJECT', 'GHOSTED');

ALTER TABLE "Application" ALTER COLUMN status DROP DEFAULT;
ALTER TABLE "Application" ALTER COLUMN status TYPE "ApplicationStatus_new" USING status::text::"ApplicationStatus_new";
ALTER TABLE "Application" ALTER COLUMN status SET DEFAULT 'PRE_APPLICATION';

DROP TYPE "ApplicationStatus";
ALTER TYPE "ApplicationStatus_new" RENAME TO "ApplicationStatus";
