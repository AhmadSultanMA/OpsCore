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
      existing.status === "APPROVED" ||
      existing.status === "SUBMITTED"
    ) {
      return NextResponse.json(
        {
          error: `Cannot sync daily logs while weekly report is ${existing.status}.`,
        },
        { status: 409 }
      );
    }

    const { report, syncSummary } = await db.$transaction(async (tx) => {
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
          action: "WEEKLY_REPORT_SYNCED",
          squadId: fresh.squadId,
          metadata: {
            weekKey: fresh.weekKey,
            added: sync.added,
            removed: sync.removed,
            total: sync.total,
          },
        },
        tx
      );

      return { report: fresh, syncSummary: sync };
    });

    return NextResponse.json({ report, sync: syncSummary }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
