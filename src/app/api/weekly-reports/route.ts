import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import {
  assertSquadAccess,
  handleApiError,
  requireRole,
  requireSession,
} from "@/lib/rbac";
import {
  createWeeklyReportSchema,
  weekKeySchema,
  weeklyReportStatusSchema,
} from "@/lib/validation";
import { getWeekInfoFromWeekKey } from "@/lib/week";
import {
  syncWeeklyReportItems,
  WEEKLY_REPORT_DETAIL_SELECT,
  WEEKLY_REPORT_LIST_SELECT,
} from "@/lib/weekly-sync";

export async function GET(req: Request) {
  try {
    const { user } = await requireSession(req);
    const { searchParams } = new URL(req.url);

    const requestedSquadId = searchParams.get("squadId")?.trim() || undefined;
    const weekKeyParam = searchParams.get("weekKey")?.trim() || undefined;
    const statusParam = searchParams.get("status")?.trim() || undefined;

    let effectiveSquadId = requestedSquadId;
    if (user.role !== "ADMIN") {
      if (requestedSquadId) {
        assertSquadAccess(user, requestedSquadId);
      }
      if (!user.squadId) {
        return NextResponse.json({ reports: [] }, { status: 200 });
      }
      effectiveSquadId = user.squadId;
    }

    if (weekKeyParam && !weekKeySchema.safeParse(weekKeyParam).success) {
      return NextResponse.json(
        { error: "Invalid weekKey format (expected YYYY-Www)" },
        { status: 400 }
      );
    }

    let statusFilter: Prisma.WeeklyReportWhereInput["status"];
    if (statusParam) {
      const parsed = weeklyReportStatusSchema.safeParse(statusParam);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid status filter" },
          { status: 400 }
        );
      }
      statusFilter = parsed.data;
    }

    const rows = await db.weeklyReport.findMany({
      where: {
        ...(effectiveSquadId ? { squadId: effectiveSquadId } : {}),
        ...(weekKeyParam ? { weekKey: weekKeyParam } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      },
      orderBy: [{ weekStartDate: "desc" }, { updatedAt: "desc" }],
      select: WEEKLY_REPORT_LIST_SELECT,
    });

    const reports = rows.map((r) => {
      const itemCount = r.items.length;
      const highlightCount = r.items.filter((i) => i.isHighlight).length;
      return {
        ...r,
        itemCount,
        highlightCount,
      };
    });

    return NextResponse.json({ reports }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireRole(["TEAM_LEAD", "ADMIN"], req);

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const payload = createWeeklyReportSchema.parse(rawBody);

    let targetSquadId: string | null = null;
    if (user.role === "TEAM_LEAD") {
      if (payload.squadId) {
        assertSquadAccess(user, payload.squadId);
      }
      if (!user.squadId) {
        return NextResponse.json(
          { error: "Your account is not assigned to an active squad" },
          { status: 400 }
        );
      }
      targetSquadId = user.squadId;
    } else {
      if (!payload.squadId) {
        return NextResponse.json(
          { error: "squadId is required when generating a weekly report as Admin" },
          { status: 400 }
        );
      }
      targetSquadId = payload.squadId;
    }

    const squad = await db.squad.findUnique({
      where: { id: targetSquadId },
      select: { id: true, isActive: true },
    });
    if (!squad || !squad.isActive) {
      return NextResponse.json(
        { error: "Selected squad does not exist or is inactive" },
        { status: 400 }
      );
    }

    let weekInfo: ReturnType<typeof getWeekInfoFromWeekKey>;
    try {
      weekInfo = getWeekInfoFromWeekKey(payload.weekKey);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid weekKey" },
        { status: 400 }
      );
    }

    const result = await db.$transaction(async (tx) => {
      let existing = await tx.weeklyReport.findUnique({
        where: {
          squadId_weekKey: {
            squadId: squad.id,
            weekKey: weekInfo.weekKey,
          },
        },
        select: { id: true, status: true },
      });

      let createdNew = false;
      if (!existing) {
        existing = await tx.weeklyReport.create({
          data: {
            squadId: squad.id,
            weekKey: weekInfo.weekKey,
            periodLabel: weekInfo.periodLabel,
            weekStartDate: weekInfo.weekStartDate,
            weekEndDate: weekInfo.weekEndDate,
            status: "DRAFT",
          },
          select: { id: true, status: true },
        });
        createdNew = true;
      }

      let syncSummary = { added: 0, removed: 0, total: 0 };
      if (
        existing.status === "DRAFT" ||
        existing.status === "REVISION_REQUESTED"
      ) {
        syncSummary = await syncWeeklyReportItems(tx, existing.id);
      }

      const report = await tx.weeklyReport.findUniqueOrThrow({
        where: { id: existing.id },
        select: WEEKLY_REPORT_DETAIL_SELECT,
      });

      if (createdNew) {
        await writeAuditLog(
          {
            actorId: user.id,
            entityType: "WeeklyReport",
            entityId: report.id,
            action: "WEEKLY_REPORT_CREATED",
            squadId: report.squadId,
            metadata: {
              weekKey: report.weekKey,
              syncedItems: syncSummary.total,
            },
          },
          tx
        );
      }

      return { report, createdNew, syncSummary };
    });

    return NextResponse.json(
      {
        report: result.report,
        created: result.createdNew,
        sync: result.syncSummary,
      },
      { status: result.createdNew ? 201 : 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
