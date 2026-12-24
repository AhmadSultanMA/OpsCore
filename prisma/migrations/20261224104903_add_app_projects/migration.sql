-- CreateEnum
CREATE TYPE "AppProjectStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'SIT_UAT', 'LIVE', 'ON_HOLD', 'CANCELLED');

-- AlterTable
ALTER TABLE "DailyActivity" ADD COLUMN     "projectId" TEXT;

-- CreateTable
CREATE TABLE "AppProject" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "squadId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "AppProjectStatus" NOT NULL DEFAULT 'PLANNED',
    "startDate" TIMESTAMP(3),
    "targetDate" TIMESTAMP(3),
    "liveDate" TIMESTAMP(3),
    "leadUserId" TEXT,
    "notes" TEXT,
    "links" JSONB NOT NULL DEFAULT '[]',
    "archivedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppProject_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AppProject_code_key" ON "AppProject"("code");

-- CreateIndex
CREATE INDEX "AppProject_applicationId_archivedAt_idx" ON "AppProject"("applicationId", "archivedAt");

-- CreateIndex
CREATE INDEX "AppProject_squadId_status_idx" ON "AppProject"("squadId", "status");

-- CreateIndex
CREATE INDEX "DailyActivity_projectId_idx" ON "DailyActivity"("projectId");

-- AddForeignKey
ALTER TABLE "AppProject" ADD CONSTRAINT "AppProject_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppProject" ADD CONSTRAINT "AppProject_squadId_fkey" FOREIGN KEY ("squadId") REFERENCES "Squad"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppProject" ADD CONSTRAINT "AppProject_leadUserId_fkey" FOREIGN KEY ("leadUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppProject" ADD CONSTRAINT "AppProject_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppProject" ADD CONSTRAINT "AppProject_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyActivity" ADD CONSTRAINT "DailyActivity_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "AppProject"("id") ON DELETE SET NULL ON UPDATE CASCADE;
