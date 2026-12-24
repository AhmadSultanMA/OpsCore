import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError, requireRole } from "@/lib/rbac";
import { reviewCommentSchema } from "@/lib/validation";
import { WEEKLY_REPORT_DETAIL_SELECT } from "@/lib/weekly-sync";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireRole(["ADMIN"], req);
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

    const { reviewComment } = reviewCommentSchema.parse(rawBody);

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

    if (existing.status !== "SUBMITTED") {
      return NextResponse.json(
        { error: "Only Submitted weekly reports can be returned for revision" },
        { status: 400 }
      );
    }

    const updated = await db.$transaction(async (tx) => {
      const saved = await tx.weeklyReport.update({
        where: { id: existing.id },
        data: {
          status: "REVISION_REQUESTED",
          submissionCount: Math.max(existing.submissionCount, 1),
          previousSubmittedAt:
            existing.submittedAt ?? existing.previousSubmittedAt ?? new Date(),
          reviewedById: user.id,
          reviewedAt: new Date(),
          reviewComment,
          version: { increment: 1 },
        },
        select: WEEKLY_REPORT_DETAIL_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "WeeklyReport",
          entityId: saved.id,
          action: "WEEKLY_REPORT_REVISION_REQUESTED",
          squadId: saved.squadId,
          metadata: {
            weekKey: saved.weekKey,
            reviewComment,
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
