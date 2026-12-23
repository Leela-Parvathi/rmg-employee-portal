-- CreateTable
CREATE TABLE "project_openings" (
    "id" TEXT NOT NULL,
    "projectName" TEXT NOT NULL,
    "leadName" TEXT,
    "roleTitle" TEXT NOT NULL,
    "workCategory" TEXT NOT NULL DEFAULT 'Developer',
    "availableSeats" INTEGER NOT NULL DEFAULT 1,
    "requiredSkills" TEXT[],
    "minExperienceYears" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_openings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "project_openings_status_idx" ON "project_openings"("status");
