import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { APP_PROJECT_SELECT, parseProjectLinks } from "@/lib/project-helpers";
import {
  assertSquadAccess,
  canManageApplicationAccess,
  handleApiError,
  requireSession,
} from "@/lib/rbac";

export async function POST(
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
      },
    });

    if (!app) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    assertSquadAccess(user, app.squadId);

    if (!canManageApplicationAccess(user, app)) {
      return NextResponse.json(
        {
          error:
            "Forbidden: only Admin or the owning Team Lead can archive a project",
        },
        { status: 403 }
      );
    }

    const existing = await db.appProject.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        applicationId: true,
        code: true,
        archivedAt: true,
      },
    });

    if (!existing || existing.applicationId !== app.id) {
      return NextResponse.json(
        { error: "Project not found for this application" },
        { status: 404 }
      );
    }

    const updated = await db.$transaction(async (tx) => {
      const proj = await tx.appProject.update({
        where: { id: existing.id },
        data: {
          archivedAt: new Date(),
          updatedById: user.id,
        },
        select: APP_PROJECT_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "AppProject",
          entityId: proj.id,
          action: "APP_PROJECT_ARCHIVED",
          squadId: proj.squadId,
          metadata: {
            applicationId: app.id,
            appCode: app.code,
            code: proj.code,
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
    return handleApiError(error);
  }
}
