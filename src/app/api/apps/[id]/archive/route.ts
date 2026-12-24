import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { APPLICATION_DETAIL_SELECT } from "@/lib/dossier-search";
import {
  assertSquadAccess,
  canManageApplicationAccess,
  handleApiError,
  requireSession,
} from "@/lib/rbac";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireSession(req);
    const { id } = await context.params;

    const existing = await db.application.findUnique({
      where: { id },
      select: {
        id: true,
        code: true,
        squadId: true,
        ownerTeamLeadId: true,
        archivedAt: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    assertSquadAccess(user, existing.squadId);

    if (!canManageApplicationAccess(user, existing)) {
      return NextResponse.json(
        {
          error:
            "Forbidden: only Admin or the Squad Team Lead can archive this application",
        },
        { status: 403 }
      );
    }

    const archived = await db.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id: existing.id },
        data: {
          status: "ARCHIVED",
          archivedAt: existing.archivedAt ?? new Date(),
          updatedById: user.id,
          version: { increment: 1 },
        },
        select: APPLICATION_DETAIL_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "Application",
          entityId: updated.id,
          action: "APP_ARCHIVED",
          squadId: updated.squadId,
          metadata: {
            code: updated.code,
          },
        },
        tx
      );

      return updated;
    });

    return NextResponse.json(
      {
        app: {
          ...archived,
          canEdit: true,
          canManageAccess: true,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
