import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { assertSquadAccess, handleApiError, requireSession } from "@/lib/rbac";
import { submitActivitySchema } from "@/lib/validation";

const DAILY_ACTIVITY_SELECT = {
  id: true,
  squadId: true,
  applicationId: true,
  projectId: true,
  activityDate: true,
  weekKey: true,
  periodMonth: true,
  category: true,
  title: true,
  description: true,
  ticketRef: true,
  keyUpdate: true,
  nextWeekPlan: true,
  progressPct: true,
  status: true,
  createdById: true,
  updatedById: true,
  submittedAt: true,
  approvedById: true,
  approvedAt: true,
  isSelfApproved: true,
  reviewComment: true,
  revisionCount: true,
  lastResubmittedAt: true,
  lastRevisionComment: true,
  resubmissionNote: true,
  version: true,
  createdAt: true,
  updatedAt: true,
  squad: { select: { id: true, code: true, name: true } },
  application: { select: { id: true, code: true, name: true, status: true } },
  project: { select: { id: true, code: true, name: true, status: true } },
  createdBy: { select: { id: true, username: true, displayName: true, role: true } },
  updatedBy: { select: { id: true, username: true, displayName: true, role: true } },
  approvedBy: { select: { id: true, username: true, displayName: true, role: true } },
  pics: {
    orderBy: { id: "asc" },
    select: {
      id: true,
      userId: true,
      user: {
        select: { id: true, username: true, displayName: true, role: true, isActive: true },
      },
    },
  },
  weeklyReportItem: {
    select: {
      id: true,
      weeklyReportId: true,
      isHighlight: true,
      weeklyReport: { select: { id: true, weekKey: true, status: true } },
    },
  },
} satisfies Prisma.DailyActivitySelect;

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireSession(req);
    const { id } = await context.params;

    let resubmissionNote: string | null | undefined = undefined;
    const contentLength = req.headers.get("content-length");
    if (contentLength && contentLength !== "0") {
      try {
        const rawBody = await req.json();
        const parsed = submitActivitySchema.parse(rawBody);
        resubmissionNote = parsed.resubmissionNote ?? null;
      } catch {
        // Ignore empty body
      }
    }

    const existing = await db.dailyActivity.findUnique({
      where: { id },
      select: {
        id: true,
        squadId: true,
        status: true,
        reviewComment: true,
        createdById: true,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Activity not found" }, { status: 404 });
    }

    assertSquadAccess(user, existing.squadId);

    const isCreator = existing.createdById === user.id;
    const isSquadTl =
      user.role === "TEAM_LEAD" && user.squadId === existing.squadId;

    if (!isCreator && !isSquadTl) {
      return NextResponse.json(
        {
          error:
            "Forbidden: only the activity author or Squad Team Lead can submit this activity",
        },
        { status: 403 }
      );
    }

    if (existing.status !== "DRAFT" && existing.status !== "REVISION_REQUESTED") {
      return NextResponse.json(
        {
          error: "Only Draft or Revision Requested activities can be submitted",
        },
        { status: 400 }
      );
    }

    const isResubmission = existing.status === "REVISION_REQUESTED";
    const now = new Date();

    const updated = await db.$transaction(async (tx) => {
      const saved = await tx.dailyActivity.update({
        where: { id: existing.id },
        data: {
          status: "SUBMITTED",
          submittedAt: now,
          ...(isResubmission
            ? {
                lastRevisionComment: existing.reviewComment,
                reviewComment: null,
                lastResubmittedAt: now,
                revisionCount: { increment: 1 },
                ...(resubmissionNote !== undefined
                  ? { resubmissionNote: resubmissionNote || null }
                  : {}),
              }
            : {}),
          updatedById: user.id,
          version: { increment: 1 },
        },
        select: DAILY_ACTIVITY_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "DailyActivity",
          entityId: saved.id,
          action: isResubmission ? "ACTIVITY_RESUBMITTED" : "ACTIVITY_SUBMITTED",
          squadId: saved.squadId,
          metadata: {
            previousStatus: existing.status,
            newStatus: "SUBMITTED",
            revisionCount: saved.revisionCount,
            weekKey: saved.weekKey,
          },
        },
        tx
      );

      return saved;
    });

    return NextResponse.json({ activity: updated }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
