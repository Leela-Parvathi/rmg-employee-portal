-- Remove PARTIALLY_AVAILABLE from AvailabilityStatus.
-- Existing rows are converted to ALLOCATED first (any active allocation means Allocated).

UPDATE "employee_availability" SET "status" = 'ALLOCATED' WHERE "status" = 'PARTIALLY_AVAILABLE';
UPDATE "employee_availability" SET "previousStatus" = 'ALLOCATED' WHERE "previousStatus" = 'PARTIALLY_AVAILABLE';

-- Recreate the enum without the removed value
ALTER TYPE "AvailabilityStatus" RENAME TO "AvailabilityStatus_old";
CREATE TYPE "AvailabilityStatus" AS ENUM ('AVAILABLE', 'ALLOCATED', 'IN_INTERVIEW', 'ON_LEAVE', 'NOT_AVAILABLE');

ALTER TABLE "employee_availability" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "employee_availability"
  ALTER COLUMN "status" TYPE "AvailabilityStatus" USING ("status"::text::"AvailabilityStatus");
ALTER TABLE "employee_availability" ALTER COLUMN "status" SET DEFAULT 'AVAILABLE';

ALTER TABLE "employee_availability"
  ALTER COLUMN "previousStatus" TYPE "AvailabilityStatus" USING ("previousStatus"::text::"AvailabilityStatus");

DROP TYPE "AvailabilityStatus_old";
