-- DropIndex
DROP INDEX "DailyActivity_applicationId_idx";

-- DropIndex
DROP INDEX "DailyActivity_squadId_status_idx";

-- DropIndex
DROP INDEX "WeeklyReport_status_idx";

-- AlterTable
ALTER TABLE "Application" ADD COLUMN     "dossierBlockCount" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "DailyActivity_activityDate_updatedAt_idx" ON "DailyActivity"("activityDate", "updatedAt");

-- CreateIndex
CREATE INDEX "DailyActivity_squadId_status_submittedAt_idx" ON "DailyActivity"("squadId", "status", "submittedAt");

-- CreateIndex
CREATE INDEX "DailyActivity_applicationId_activityDate_idx" ON "DailyActivity"("applicationId", "activityDate");

-- CreateIndex
CREATE INDEX "WeeklyReport_squadId_weekStartDate_idx" ON "WeeklyReport"("squadId", "weekStartDate");

-- CreateIndex
CREATE INDEX "WeeklyReport_status_submittedAt_idx" ON "WeeklyReport"("status", "submittedAt");

-- Backfill dossierBlockCount from existing dossierBlocks JSON array
UPDATE "Application" SET "dossierBlockCount" = CASE WHEN jsonb_typeof("dossierBlocks"::jsonb) = 'array' THEN jsonb_array_length("dossierBlocks"::jsonb) ELSE 0 END;
