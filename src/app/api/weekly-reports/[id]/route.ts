import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import {
  assertSquadAccess,
  handleApiError,
  requireRole,
  requireSession,
} from "@/lib/rbac";
import { updateWeeklyReportSchema } from "@/lib/validation";
import { WEEKLY_REPORT_DETAIL_SELECT } from "@/lib/weekly-sync";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireSession(req);
    const { id } = await context.params;

    const report = await db.weeklyReport.findUnique({
      where: { id },
      select: WEEKLY_REPORT_DETAIL_SELECT,
    });

    if (!report) {
      return NextResponse.json(
        { error: "Weekly report not found" },
        { status: 404 }
      );
    }

    assertSquadAccess(user, report.squadId);

    return NextResponse.json({ report }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(["TEAM_LEAD"], req);
    const { id } = await context.params;

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const payload = updateWeeklyReportSchema.parse(rawBody);

    const existing = await db.weeklyReport.findUnique({
      where: { id },
      select: {
        id: true,
        squadId: true,
        weekKey: true,
        status: true,
        version: true,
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
            "Weekly report can only be edited while in Draft or Revision Requested status",
        },
        { status: 409 }
      );
    }

    const updated = await db.$transaction(async (tx) => {
      const res = await tx.weeklyReport.updateMany({
        where: { id: existing.id, version: payload.version },
        data: {
          ...(payload.executiveSummary !== undefined
            ? { executiveSummary: payload.executiveSummary }
            : {}),
          ...(payload.updateNote !== undefined
            ? { updateNote: payload.updateNote }
            : {}),
          version: { increment: 1 },
        },
      });

      if (res.count === 0) {
        return null;
      }

      const fresh = await tx.weeklyReport.findUniqueOrThrow({
        where: { id: existing.id },
        select: WEEKLY_REPORT_DETAIL_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "WeeklyReport",
          entityId: fresh.id,
          action: "WEEKLY_REPORT_UPDATED",
          squadId: fresh.squadId,
          metadata: {
            weekKey: fresh.weekKey,
            version: fresh.version,
          },
        },
        tx
      );

      return fresh;
    });

    if (!updated) {
      return NextResponse.json(
        {
          error:
            "Version conflict: this weekly report was modified. Reload and try again.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({ report: updated }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
