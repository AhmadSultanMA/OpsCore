-- AlterTable
ALTER TABLE "WeeklyReport" ADD COLUMN     "previousSubmittedAt" TIMESTAMP(3),
ADD COLUMN     "submissionCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "updateNote" TEXT;

-- AlterTable
ALTER TABLE "WeeklyReportItem" ADD COLUMN     "addedInRound" INTEGER NOT NULL DEFAULT 1;

-- Backfill existing non-draft weekly reports as round 1 so subsequent reopens/resubmits appear as Updated (v2+)
UPDATE "WeeklyReport" SET "submissionCount" = 1 WHERE "status" IN ('SUBMITTED', 'APPROVED', 'REVISION_REQUESTED');
