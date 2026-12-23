-- AlterTable
ALTER TABLE "project_allocations" ADD COLUMN "projectOpeningId" TEXT;
ALTER TABLE "interviews" ADD COLUMN "projectOpeningId" TEXT;

-- AddForeignKey
ALTER TABLE "project_allocations" ADD CONSTRAINT "project_allocations_projectOpeningId_fkey" FOREIGN KEY ("projectOpeningId") REFERENCES "project_openings"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_projectOpeningId_fkey" FOREIGN KEY ("projectOpeningId") REFERENCES "project_openings"("id") ON DELETE SET NULL ON UPDATE CASCADE;
