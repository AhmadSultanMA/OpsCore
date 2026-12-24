import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { APP_PROJECT_SELECT, parseProjectLinks } from "@/lib/project-helpers";
import {
  assertSquadAccess,
  canEditApplication,
  canManageApplicationAccess,
  handleApiError,
  requireSession,
} from "@/lib/rbac";
import { updateAppProjectSchema } from "@/lib/validation";
import { normalizeWibDate } from "@/lib/week";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; projectId: string }> }
) {
  try {
    const { user } = await requireSession(req);
    const { id, projectId } = await context.params;

    const app = await db.application.findUnique({
      where: { id },
      select: {
        id: true,
        code: true,
        squadId: true,
        ownerTeamLeadId: true,
        sme1Id: true,
        sme2Id: true,
        status: true,
        archivedAt: true,
        editors: { select: { userId: true } },
      },
    });

    if (!app) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    assertSquadAccess(user, app.squadId);

    const isArchivedApp = app.archivedAt !== null || app.status === "ARCHIVED";
    const allowed = isArchivedApp
      ? canManageApplicationAccess(user, app)
      : canEditApplication(user, app);

    if (!allowed) {
      return NextResponse.json(
        {
          error:
            "Forbidden: you do not have edit permission for projects under this application",
        },
        { status: 403 }
      );
    }

    const existing = await db.appProject.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        applicationId: true,
        squadId: true,
        startDate: true,
        targetDate: true,
        liveDate: true,
      },
    });

    if (!existing || existing.applicationId !== app.id) {
      return NextResponse.json(
        { error: "Project not found for this application" },
        { status: 404 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const payload = updateAppProjectSchema.parse(rawBody);

    // Date sanity against existing values when partially updated
    const effectiveStart =
      payload.startDate !== undefined
        ? payload.startDate
        : existing.startDate
          ? existing.startDate.toISOString().slice(0, 10)
          : null;
    const effectiveTarget =
      payload.targetDate !== undefined
        ? payload.targetDate
        : existing.targetDate
          ? existing.targetDate.toISOString().slice(0, 10)
          : null;
    const effectiveLive =
      payload.liveDate !== undefined
        ? payload.liveDate
        : existing.liveDate
          ? existing.liveDate.toISOString().slice(0, 10)
          : null;

    if (effectiveStart && effectiveTarget && effectiveTarget < effectiveStart) {
      return NextResponse.json(
        { error: "Target date cannot be earlier than start date" },
        { status: 400 }
      );
    }
    if (effectiveStart && effectiveLive && effectiveLive < effectiveStart) {
      return NextResponse.json(
        { error: "Live date cannot be earlier than start date" },
        { status: 400 }
      );
    }

    if (payload.leadUserId) {
      const lead = await db.user.findUnique({
        where: { id: payload.leadUserId },
        select: { id: true, squadId: true, isActive: true },
      });
      if (!lead || !lead.isActive || lead.squadId !== app.squadId) {
        return NextResponse.json(
          { error: "Project lead must be an active member of the same team" },
          { status: 400 }
        );
      }
    }

    const updated = await db.$transaction(async (tx) => {
      const proj = await tx.appProject.update({
        where: { id: existing.id },
        data: {
          ...(payload.code !== undefined ? { code: payload.code } : {}),
          ...(payload.name !== undefined ? { name: payload.name } : {}),
          ...(payload.description !== undefined
            ? { description: payload.description }
            : {}),
          ...(payload.status !== undefined ? { status: payload.status } : {}),
          ...(payload.startDate !== undefined
            ? {
                startDate: payload.startDate
                  ? normalizeWibDate(payload.startDate)
                  : null,
              }
            : {}),
          ...(payload.targetDate !== undefined
            ? {
                targetDate: payload.targetDate
                  ? normalizeWibDate(payload.targetDate)
                  : null,
              }
            : {}),
          ...(payload.liveDate !== undefined
            ? {
                liveDate: payload.liveDate
                  ? normalizeWibDate(payload.liveDate)
                  : null,
              }
            : {}),
          ...(payload.leadUserId !== undefined
            ? { leadUserId: payload.leadUserId }
            : {}),
          ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
          ...(payload.links !== undefined ? { links: payload.links } : {}),
          updatedById: user.id,
        },
        select: APP_PROJECT_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "AppProject",
          entityId: proj.id,
          action: "APP_PROJECT_UPDATED",
          squadId: proj.squadId,
          metadata: {
            applicationId: app.id,
            appCode: app.code,
            code: proj.code,
            status: proj.status,
          },
        },
        tx
      );

      return proj;
    });

    return NextResponse.json(
      {
        project: {
          ...updated,
          links: parseProjectLinks(updated.links),
          activityCount: updated._count.activities,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Project code already exists" },
        { status: 409 }
      );
    }
    return handleApiError(error);
  }
}
