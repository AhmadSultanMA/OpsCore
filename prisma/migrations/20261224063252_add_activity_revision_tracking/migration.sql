-- AlterTable
ALTER TABLE "DailyActivity" ADD COLUMN     "lastResubmittedAt" TIMESTAMP(3),
ADD COLUMN     "lastRevisionComment" TEXT,
ADD COLUMN     "resubmissionNote" TEXT,
ADD COLUMN     "revisionCount" INTEGER NOT NULL DEFAULT 0;
