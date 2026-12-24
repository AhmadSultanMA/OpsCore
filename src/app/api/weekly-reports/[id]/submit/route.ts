import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { assertSquadAccess, handleApiError, requireRole } from "@/lib/rbac";
import { submitWeeklyReportSchema } from "@/lib/validation";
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

    let updateNoteInput: string | null | undefined = undefined;
    const contentLength = req.headers.get("content-length");
    if (contentLength && contentLength !== "0") {
      try {
        const rawBody = await req.json();
        const parsed = submitWeeklyReportSchema.parse(rawBody);
        updateNoteInput = parsed.updateNote;
      } catch (err) {
        if (err && typeof err === "object" && "issues" in err) {
          throw err;
        }
      }
    }

    const existing = await db.weeklyReport.findUnique({
      where: { id },
      select: {
        id: true,
        squadId: true,
        weekKey: true,
        status: true,
        submissionCount: true,
        updateNote: true,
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

    const isResubmission = existing.submissionCount >= 1;
    const nextRound = existing.submissionCount + 1;

    const updated = await db.$transaction(async (tx) => {
      const sync = await syncWeeklyReportItems(tx, existing.id);

      const resolvedUpdateNote = isResubmission
        ? updateNoteInput !== undefined
          ? updateNoteInput
          : existing.updateNote
        : null;

      const saved = await tx.weeklyReport.update({
        where: { id: existing.id },
        data: {
          status: "SUBMITTED",
          submittedById: user.id,
          submittedAt: new Date(),
          submissionCount: nextRound,
          updateNote: resolvedUpdateNote,
          version: { increment: 1 },
        },
        select: WEEKLY_REPORT_DETAIL_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "WeeklyReport",
          entityId: saved.id,
          action: isResubmission
            ? "WEEKLY_REPORT_RESUBMITTED"
            : "WEEKLY_REPORT_SUBMITTED",
          squadId: saved.squadId,
          metadata: {
            weekKey: saved.weekKey,
            submissionCount: saved.submissionCount,
            updateNote: saved.updateNote,
            itemCount: sync.total,
            addedOnSubmit: sync.added,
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
