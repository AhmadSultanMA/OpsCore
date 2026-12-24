import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { assertSquadAccess, handleApiError, requireRole } from "@/lib/rbac";
import { weekKeySchema } from "@/lib/validation";

export async function GET(req: Request) {
  try {
    const { user } = await requireRole(["ADMIN", "TEAM_LEAD"], req);
    const { searchParams } = new URL(req.url);

    const requestedSquadId = searchParams.get("squadId")?.trim() || undefined;
    const weekKeyParam = searchParams.get("weekKey")?.trim() || undefined;

    let effectiveSquadId = requestedSquadId;
    if (user.role === "TEAM_LEAD") {
      if (requestedSquadId) {
        assertSquadAccess(user, requestedSquadId);
      }
      if (!user.squadId) {
        return NextResponse.json({ highlights: [] }, { status: 200 });
      }
      effectiveSquadId = user.squadId;
    }

    if (weekKeyParam && !weekKeySchema.safeParse(weekKeyParam).success) {
      return NextResponse.json(
        { error: "Invalid weekKey format (expected YYYY-Www)" },
        { status: 400 }
      );
    }

    const rawLimit = Number(searchParams.get("limit") ?? "50");
    const limit =
      Number.isFinite(rawLimit) && rawLimit >= 1
        ? Math.min(100, Math.floor(rawLimit))
        : 50;

    const highlights = await db.weeklyReportItem.findMany({
      where: {
        isHighlight: true,
        weeklyReport: {
          ...(effectiveSquadId ? { squadId: effectiveSquadId } : {}),
          ...(weekKeyParam ? { weekKey: weekKeyParam } : {}),
        },
      },
      orderBy: [
        { weeklyReport: { weekStartDate: "desc" } },
        { updatedAt: "desc" },
      ],
      take: limit,
      select: {
        id: true,
        weeklyReportId: true,
        dailyActivityId: true,
        applicationId: true,
        progressFromLastWeek: true,
        statusThisWeek: true,
        nextWeekPlan: true,
        isHighlight: true,
        highlightReason: true,
        updatedAt: true,
        application: {
          select: { id: true, code: true, name: true, criticality: true },
        },
        weeklyReport: {
          select: {
            id: true,
            weekKey: true,
            periodLabel: true,
            weekStartDate: true,
            status: true,
            squadId: true,
            squad: {
              select: {
                id: true,
                code: true,
                name: true,
                unit: { select: { code: true, name: true } },
              },
            },
          },
        },
        dailyActivity: {
          select: {
            id: true,
            activityDate: true,
            category: true,
            title: true,
            ticketRef: true,
            progressPct: true,
            isSelfApproved: true,
            pics: {
              orderBy: { id: "asc" },
              select: {
                id: true,
                userId: true,
                user: { select: { id: true, displayName: true } },
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ highlights }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
