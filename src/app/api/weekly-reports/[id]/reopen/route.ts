import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { assertSquadAccess, handleApiError, requireRole } from "@/lib/rbac";
import {
  syncWeeklyReportItems,
  WEEKLY_REPORT_DETAIL_SELECT,
} from "@/lib/weekly-sync";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(["TEAM_LEAD"], req);
    const { id } = await context.params;

    const existing = await db.weeklyReport.findUnique({
      where: { id },
      select: {
        id: true,
        squadId: true,
        weekKey: true,
        status: true,
        submissionCount: true,
        submittedAt: true,
        previousSubmittedAt: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Weekly report not found" },
        { status: 404 }
      );
    }

    assertSquadAccess(user, existing.squadId);

    if (
      existing.status !== "SUBMITTED" &&
      existing.status !== "APPROVED"
    ) {
      return NextResponse.json(
        {
          error:
            "Only Submitted or Approved weekly reports can be withdrawn or reopened",
        },
        { status: 400 }
      );
    }

    const previousStatus = existing.status;

    const { report, syncSummary } = await db.$transaction(async (tx) => {
      await tx.weeklyReport.update({
        where: { id: existing.id },
        data: {
          status: "DRAFT",
          submissionCount: Math.max(existing.submissionCount, 1),
          previousSubmittedAt:
            existing.submittedAt ?? existing.previousSubmittedAt ?? new Date(),
          version: { increment: 1 },
        },
      });

      const sync = await syncWeeklyReportItems(tx, existing.id);

      const fresh = await tx.weeklyReport.findUniqueOrThrow({
        where: { id: existing.id },
        select: WEEKLY_REPORT_DETAIL_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "WeeklyReport",
          entityId: fresh.id,
          action:
            previousStatus === "APPROVED"
              ? "WEEKLY_REPORT_REOPENED"
              : "WEEKLY_REPORT_WITHDRAWN",
          squadId: fresh.squadId,
          metadata: {
            weekKey: fresh.weekKey,
            previousStatus,
            added: sync.added,
            removed: sync.removed,
            total: sync.total,
          },
        },
        tx
      );

      return { report: fresh, syncSummary: sync };
    });

    return NextResponse.json(
      { report, sync: syncSummary, previousStatus },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
