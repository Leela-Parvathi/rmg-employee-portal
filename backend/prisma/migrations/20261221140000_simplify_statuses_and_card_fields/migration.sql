-- Simplify AvailabilityStatus to 3 values: AVAILABLE, ALLOCATED, IN_INTERVIEW
UPDATE "employee_availability" SET "status" = 'AVAILABLE' WHERE "status" IN ('ON_LEAVE', 'NOT_AVAILABLE');
UPDATE "employee_availability" SET "previousStatus" = 'AVAILABLE' WHERE "previousStatus" IN ('ON_LEAVE', 'NOT_AVAILABLE');

ALTER TYPE "AvailabilityStatus" RENAME TO "AvailabilityStatus_old2";
CREATE TYPE "AvailabilityStatus" AS ENUM ('AVAILABLE', 'ALLOCATED', 'IN_INTERVIEW');

ALTER TABLE "employee_availability" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "employee_availability"
  ALTER COLUMN "status" TYPE "AvailabilityStatus" USING ("status"::text::"AvailabilityStatus");
ALTER TABLE "employee_availability" ALTER COLUMN "status" SET DEFAULT 'AVAILABLE';

ALTER TABLE "employee_availability"
  ALTER COLUMN "previousStatus" TYPE "AvailabilityStatus" USING ("previousStatus"::text::"AvailabilityStatus");

DROP TYPE "AvailabilityStatus_old2";

-- Add workCategory (Developer / Testing) and project/manager fields to employees
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "workCategory" TEXT NOT NULL DEFAULT 'Developer';
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "previousProjectName" TEXT;
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "previousManagerName" TEXT;
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "currentProjectName" TEXT;
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "currentManagerName" TEXT;
