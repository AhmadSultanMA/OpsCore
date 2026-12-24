import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { assertSquadAccess, handleApiError, requireRole } from "@/lib/rbac";
import { updateWeeklyReportItemSchema } from "@/lib/validation";
import { WEEKLY_REPORT_ITEM_SELECT } from "@/lib/weekly-sync";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const { user } = await requireRole(["TEAM_LEAD"], req);
    const { id, itemId } = await context.params;

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const payload = updateWeeklyReportItemSchema.parse(rawBody);

    const report = await db.weeklyReport.findUnique({
      where: { id },
      select: {
        id: true,
        squadId: true,
        weekKey: true,
        status: true,
      },
    });

    if (!report) {
      return NextResponse.json(
        { error: "Weekly report not found" },
        { status: 404 }
      );
    }

    assertSquadAccess(user, report.squadId);

    if (
      report.status !== "DRAFT" &&
      report.status !== "REVISION_REQUESTED"
    ) {
      return NextResponse.json(
        {
          error:
            "Weekly report items can only be edited while the report is Draft or Revision Requested",
        },
        { status: 409 }
      );
    }

    const existingItem = await db.weeklyReportItem.findUnique({
      where: { id: itemId },
      select: {
        id: true,
        weeklyReportId: true,
        isHighlight: true,
      },
    });

    if (!existingItem || existingItem.weeklyReportId !== report.id) {
      return NextResponse.json(
        { error: "Weekly report item not found" },
        { status: 404 }
      );
    }

    const nextHighlight =
      payload.isHighlight !== undefined
        ? payload.isHighlight
        : existingItem.isHighlight;

    const updatedItem = await db.$transaction(async (tx) => {
      const saved = await tx.weeklyReportItem.update({
        where: { id: existingItem.id },
        data: {
          ...(payload.progressFromLastWeek !== undefined
            ? { progressFromLastWeek: payload.progressFromLastWeek }
            : {}),
          ...(payload.statusThisWeek !== undefined
            ? { statusThisWeek: payload.statusThisWeek }
            : {}),
          ...(payload.nextWeekPlan !== undefined
            ? { nextWeekPlan: payload.nextWeekPlan }
            : {}),
          ...(payload.isHighlight !== undefined
            ? { isHighlight: payload.isHighlight }
            : {}),
          ...(nextHighlight === false
            ? { highlightReason: null }
            : payload.highlightReason !== undefined
              ? { highlightReason: payload.highlightReason }
              : {}),
          ...(payload.sortOrder !== undefined
            ? { sortOrder: payload.sortOrder }
            : {}),
        },
        select: WEEKLY_REPORT_ITEM_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "WeeklyReportItem",
          entityId: saved.id,
          action: "WEEKLY_REPORT_ITEM_UPDATED",
          squadId: report.squadId,
          metadata: {
            weeklyReportId: report.id,
            weekKey: report.weekKey,
            isHighlight: saved.isHighlight,
          },
        },
        tx
      );

      return saved;
    });

    return NextResponse.json({ item: updatedItem }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
