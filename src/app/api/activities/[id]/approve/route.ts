import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { assertSquadAccess, handleApiError, requireRole } from "@/lib/rbac";
import { optionalReviewCommentSchema } from "@/lib/validation";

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
    const { user } = await requireRole(["TEAM_LEAD"], req);
    const { id } = await context.params;

    let reviewComment: string | null = null;
    const contentLength = req.headers.get("content-length");
    if (contentLength && contentLength !== "0") {
      try {
        const rawBody = await req.json();
        const parsed = optionalReviewCommentSchema.parse(rawBody);
        reviewComment = parsed.reviewComment ?? null;
      } catch {
        // Ignore empty body; rethrow only if malformed JSON with content
      }
    }

    const existing = await db.dailyActivity.findUnique({
      where: { id },
      select: {
        id: true,
        squadId: true,
        status: true,
        createdById: true,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Activity not found" }, { status: 404 });
    }

    assertSquadAccess(user, existing.squadId);

    if (existing.createdById === user.id) {
      return NextResponse.json(
        {
          error:
            "Team Leads cannot approve their own activity via /approve. Use the explicit /self-approve endpoint instead.",
        },
        { status: 400 }
      );
    }

    if (existing.status !== "SUBMITTED") {
      return NextResponse.json(
        { error: "Only Submitted activities can be approved" },
        { status: 400 }
      );
    }

    const now = new Date();
    const updated = await db.$transaction(async (tx) => {
      const saved = await tx.dailyActivity.update({
        where: { id: existing.id },
        data: {
          status: "APPROVED",
          approvedById: user.id,
          approvedAt: now,
          isSelfApproved: false,
          reviewComment,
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
          action: "ACTIVITY_APPROVED",
          squadId: saved.squadId,
          metadata: {
            weekKey: saved.weekKey,
            isSelfApproved: false,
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
