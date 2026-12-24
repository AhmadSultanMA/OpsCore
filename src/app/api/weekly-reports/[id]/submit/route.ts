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
      existing.status !== "DRAFT" &&
      existing.status !== "REVISION_REQUESTED"
    ) {
      return NextResponse.json(
        {
          error:
            "Only Draft or Revision Requested weekly reports can be submitted",
        },
        { status: 400 }
      );
    }

    const updated = await db.$transaction(async (tx) => {
      const sync = await syncWeeklyReportItems(tx, existing.id);

      const saved = await tx.weeklyReport.update({
        where: { id: existing.id },
        data: {
          status: "SUBMITTED",
          submittedById: user.id,
          submittedAt: new Date(),
          version: { increment: 1 },
        },
        select: WEEKLY_REPORT_DETAIL_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "WeeklyReport",
          entityId: saved.id,
          action: "WEEKLY_REPORT_SUBMITTED",
          squadId: saved.squadId,
          metadata: {
            weekKey: saved.weekKey,
            itemCount: sync.total,
          },
        },
        tx
      );

      return saved;
    });

    return NextResponse.json({ report: updated }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
