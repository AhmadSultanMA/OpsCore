import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import {
  assertSquadAccess,
  canManageApplicationAccess,
  handleApiError,
  requireSession,
} from "@/lib/rbac";
import { updateAppEditorsSchema } from "@/lib/validation";

export async function PUT(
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

    const parsed = updateAppEditorsSchema.parse(rawBody);
    const uniqueUserIds = Array.from(new Set(parsed.userIds));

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
            "Forbidden: only Admin or the Squad Team Lead can manage delegated editors",
        },
        { status: 403 }
      );
    }

    if (uniqueUserIds.length > 0) {
      const validMembers = await db.user.findMany({
        where: {
          id: { in: uniqueUserIds },
          squadId: app.squadId,
          isActive: true,
        },
        select: { id: true },
      });

      if (validMembers.length !== uniqueUserIds.length) {
        return NextResponse.json(
          {
            error:
              "All delegated editors must be active members of the application's squad",
          },
          { status: 400 }
        );
      }
    }

    const editors = await db.$transaction(async (tx) => {
      await tx.appEditor.deleteMany({
        where: {
          applicationId: app.id,
          ...(uniqueUserIds.length > 0
            ? { userId: { notIn: uniqueUserIds } }
            : {}),
        },
      });

      for (const targetUserId of uniqueUserIds) {
        await tx.appEditor.upsert({
          where: {
            applicationId_userId: {
              applicationId: app.id,
              userId: targetUserId,
            },
          },
          update: {},
          create: {
            applicationId: app.id,
            userId: targetUserId,
            grantedById: user.id,
          },
        });
      }

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "Application",
          entityId: app.id,
          action: "APP_EDITORS_UPDATED",
          squadId: app.squadId,
          metadata: {
            code: app.code,
            editorUserIds: uniqueUserIds,
          },
        },
        tx
      );

      return tx.appEditor.findMany({
        where: { applicationId: app.id },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          userId: true,
          grantedById: true,
          createdAt: true,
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
      });
    });

    return NextResponse.json({ editors }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
