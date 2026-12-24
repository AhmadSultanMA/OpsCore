import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { assertSquadAccess, handleApiError, requireSession } from "@/lib/rbac";
import { updateActivitySchema } from "@/lib/validation";
import { getWibWeekInfo } from "@/lib/week";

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
  squad: {
    select: { id: true, code: true, name: true },
  },
  application: {
    select: { id: true, code: true, name: true, status: true },
  },
  project: {
    select: { id: true, code: true, name: true, status: true },
  },
  createdBy: {
    select: { id: true, username: true, displayName: true, role: true },
  },
  updatedBy: {
    select: { id: true, username: true, displayName: true, role: true },
  },
  approvedBy: {
    select: { id: true, username: true, displayName: true, role: true },
  },
  pics: {
    orderBy: { id: "asc" },
    select: {
      id: true,
      userId: true,
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          role: true,
          isActive: true,
        },
      },
    },
  },
  weeklyReportItem: {
    select: {
      id: true,
      weeklyReportId: true,
      isHighlight: true,
      weeklyReport: {
        select: { id: true, weekKey: true, status: true },
      },
    },
  },
} satisfies Prisma.DailyActivitySelect;

class VersionConflictError extends Error {
  readonly currentVersion: number;

  constructor(currentVersion: number) {
    super("Version conflict: activity was modified by another user.");
    this.name = "VersionConflictError";
    this.currentVersion = currentVersion;
  }
}

class ApprovedWeeklyReportLockError extends Error {
  readonly weekKey: string;

  constructor(weekKey: string) {
    super(
      `Cannot edit this approved activity because Weekly Report (${weekKey}) is already Approved. Ask the Department Head to return the weekly report for revision first.`
    );
    this.name = "ApprovedWeeklyReportLockError";
    this.weekKey = weekKey;
  }
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireSession(req);
    const { id } = await context.params;

    const activity = await db.dailyActivity.findUnique({
      where: { id },
      select: DAILY_ACTIVITY_SELECT,
    });

    if (!activity) {
      return NextResponse.json({ error: "Activity not found" }, { status: 404 });
    }

    assertSquadAccess(user, activity.squadId);

    return NextResponse.json({ activity }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireSession(req);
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

    const payload = updateActivitySchema.parse(rawBody);

    const existing = await db.dailyActivity.findUnique({
      where: { id },
      select: {
        id: true,
        squadId: true,
        applicationId: true,
        projectId: true,
        status: true,
        reviewComment: true,
        createdById: true,
        version: true,
        pics: { select: { userId: true } },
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
            "Forbidden: only the activity author or Squad Team Lead can edit this activity",
        },
        { status: 403 }
      );
    }

    if (payload.applicationId !== undefined && payload.applicationId !== null) {
      const app = await db.application.findUnique({
        where: { id: payload.applicationId },
        select: {
          id: true,
          squadId: true,
          status: true,
          archivedAt: true,
        },
      });
      if (
        !app ||
        app.squadId !== existing.squadId ||
        (payload.applicationId !== existing.applicationId &&
          (app.archivedAt !== null || app.status === "ARCHIVED"))
      ) {
        return NextResponse.json(
          {
            error:
              "Linked application must be an active application belonging to the same squad",
          },
          { status: 400 }
        );
      }
    }

    const effectiveApplicationId =
      payload.applicationId !== undefined
        ? payload.applicationId
        : existing.applicationId;

    let resolvedProjectId: string | null | undefined = payload.projectId;
    if (
      payload.applicationId !== undefined &&
      payload.applicationId !== existing.applicationId &&
      payload.projectId === undefined
    ) {
      resolvedProjectId = null;
    }

    const effectiveProjectId =
      resolvedProjectId !== undefined ? resolvedProjectId : existing.projectId;

    if (effectiveProjectId && !effectiveApplicationId) {
      return NextResponse.json(
        {
          error:
            "A linked application is required when selecting a project/phase",
        },
        { status: 400 }
      );
    }

    if (effectiveProjectId && resolvedProjectId !== undefined) {
      const proj = await db.appProject.findUnique({
        where: { id: effectiveProjectId },
        select: {
          id: true,
          applicationId: true,
          squadId: true,
          archivedAt: true,
        },
      });
      if (!proj) {
        return NextResponse.json(
          { error: "Selected project does not exist" },
          { status: 400 }
        );
      }
      if (proj.squadId !== existing.squadId) {
        return NextResponse.json(
          { error: "Forbidden: project belongs to another team" },
          { status: 403 }
        );
      }
      if (
        proj.applicationId !== effectiveApplicationId ||
        (effectiveProjectId !== existing.projectId && proj.archivedAt !== null)
      ) {
        return NextResponse.json(
          {
            error:
              "Selected project must be an active project belonging to the selected application",
          },
          { status: 400 }
        );
      }
    }

    const uniquePicIds = payload.picIds
      ? Array.from(new Set(payload.picIds))
      : undefined;

    if (uniquePicIds) {
      const existingPicIdSet = new Set(existing.pics.map((p) => p.userId));
      const newlyAddedPicIds = uniquePicIds.filter(
        (uid) => !existingPicIdSet.has(uid)
      );
      if (newlyAddedPicIds.length > 0) {
        const validPics = await db.user.findMany({
          where: {
            id: { in: newlyAddedPicIds },
            squadId: existing.squadId,
            isActive: true,
          },
          select: { id: true },
        });
        if (validPics.length !== newlyAddedPicIds.length) {
          return NextResponse.json(
            { error: "All selected PICs must be active members of the squad" },
            { status: 400 }
          );
        }
      }
    }

    const weekInfo = payload.activityDate
      ? getWibWeekInfo(payload.activityDate)
      : undefined;

    const wasApproved = existing.status === "APPROVED";
    const isResubmittingRevision =
      existing.status === "REVISION_REQUESTED" && payload.resubmit === true;
    const now = new Date();

    const updated = await db.$transaction(async (tx) => {
      let unlinkedWeeklyReportId: string | null = null;

      if (wasApproved) {
        const linkedItem = await tx.weeklyReportItem.findUnique({
          where: { dailyActivityId: existing.id },
          select: {
            id: true,
            weeklyReportId: true,
            weeklyReport: {
              select: {
                id: true,
                weekKey: true,
                status: true,
              },
            },
          },
        });

        if (linkedItem) {
          if (linkedItem.weeklyReport.status === "APPROVED") {
            throw new ApprovedWeeklyReportLockError(
              linkedItem.weeklyReport.weekKey
            );
          }
          await tx.weeklyReportItem.delete({ where: { id: linkedItem.id } });
          unlinkedWeeklyReportId = linkedItem.weeklyReportId;
        }
      }

      const result = await tx.dailyActivity.updateMany({
        where: {
          id: existing.id,
          version: payload.version,
        },
        data: {
          ...(payload.applicationId !== undefined
            ? { applicationId: payload.applicationId }
            : {}),
          ...(resolvedProjectId !== undefined
            ? { projectId: resolvedProjectId }
            : {}),
          ...(weekInfo
            ? {
                activityDate: weekInfo.activityDate,
                weekKey: weekInfo.weekKey,
                periodMonth: weekInfo.periodMonth,
              }
            : {}),
          ...(payload.category !== undefined
            ? { category: payload.category }
            : {}),
          ...(payload.title !== undefined ? { title: payload.title } : {}),
          ...(payload.description !== undefined
            ? { description: payload.description }
            : {}),
          ...(payload.ticketRef !== undefined
            ? { ticketRef: payload.ticketRef }
            : {}),
          ...(payload.keyUpdate !== undefined
            ? { keyUpdate: payload.keyUpdate }
            : {}),
          ...(payload.nextWeekPlan !== undefined
            ? { nextWeekPlan: payload.nextWeekPlan }
            : {}),
          ...(payload.progressPct !== undefined
            ? { progressPct: payload.progressPct }
            : {}),
          ...(payload.resubmissionNote !== undefined
            ? { resubmissionNote: payload.resubmissionNote || null }
            : {}),
          ...(wasApproved
            ? {
                status: "SUBMITTED",
                submittedAt: now,
                lastResubmittedAt: now,
                revisionCount: { increment: 1 },
                approvedById: null,
                approvedAt: null,
                isSelfApproved: false,
              }
            : {}),
          ...(isResubmittingRevision
            ? {
                status: "SUBMITTED",
                submittedAt: now,
                lastResubmittedAt: now,
                lastRevisionComment: existing.reviewComment,
                reviewComment: null,
                revisionCount: { increment: 1 },
              }
            : {}),
          updatedById: user.id,
          version: { increment: 1 },
        },
      });

      if (result.count === 0) {
        const latest = await tx.dailyActivity.findUnique({
          where: { id: existing.id },
          select: { version: true },
        });
        throw new VersionConflictError(latest?.version ?? existing.version);
      }

      if (uniquePicIds) {
        await tx.activityPic.deleteMany({
          where: {
            activityId: existing.id,
            userId: { notIn: uniquePicIds },
          },
        });
        for (const uid of uniquePicIds) {
          await tx.activityPic.upsert({
            where: {
              activityId_userId: {
                activityId: existing.id,
                userId: uid,
              },
            },
            update: {},
            create: {
              activityId: existing.id,
              userId: uid,
            },
          });
        }
      }

      const fresh = await tx.dailyActivity.findUniqueOrThrow({
        where: { id: existing.id },
        select: DAILY_ACTIVITY_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "DailyActivity",
          entityId: fresh.id,
          action: isResubmittingRevision
            ? "ACTIVITY_RESUBMITTED"
            : wasApproved
              ? "ACTIVITY_EDITED_RESET_TO_SUBMITTED"
              : "ACTIVITY_UPDATED",
          squadId: fresh.squadId,
          metadata: {
            previousStatus: existing.status,
            newStatus: fresh.status,
            revisionCount: fresh.revisionCount,
            previousVersion: payload.version,
            newVersion: fresh.version,
            unlinkedWeeklyReportId,
          },
        },
        tx
      );

      return fresh;
    });

    return NextResponse.json(
      {
        activity: updated,
        resetFromApproved: wasApproved,
        resubmitted: isResubmittingRevision,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof VersionConflictError) {
      return NextResponse.json(
        {
          error:
            "Version conflict: this activity was updated by another user. Reload and try again.",
          currentVersion: error.currentVersion,
        },
        { status: 409 }
      );
    }
    if (error instanceof ApprovedWeeklyReportLockError) {
      return NextResponse.json(
        {
          error: error.message,
          weekKey: error.weekKey,
        },
        { status: 409 }
      );
    }
    return handleApiError(error);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireSession(req);
    const { id } = await context.params;

    const existing = await db.dailyActivity.findUnique({
      where: { id },
      select: {
        id: true,
        squadId: true,
        title: true,
        status: true,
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
        { error: "Forbidden: only the author or Squad Team Lead can delete this draft" },
        { status: 403 }
      );
    }

    if (existing.status !== "DRAFT") {
      return NextResponse.json(
        { error: "Only Draft activities can be deleted" },
        { status: 400 }
      );
    }

    await db.$transaction(async (tx) => {
      await tx.dailyActivity.delete({ where: { id: existing.id } });
      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "DailyActivity",
          entityId: existing.id,
          action: "ACTIVITY_DELETED",
          squadId: existing.squadId,
          metadata: { title: existing.title },
        },
        tx
      );
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
