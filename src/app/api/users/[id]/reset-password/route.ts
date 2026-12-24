import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  canManageTargetUser,
  handleApiError,
  requireRole,
} from "@/lib/rbac";
import { resetPasswordSchema } from "@/lib/validation";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user: actor } = await requireRole(["ADMIN", "TEAM_LEAD"], req);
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

    const { newPassword } = resetPasswordSchema.parse(rawBody);

    const target = await db.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        role: true,
        squadId: true,
      },
    });

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (
      !canManageTargetUser(actor, {
        id: target.id,
        role: target.role,
        squadId: target.squadId,
      })
    ) {
      return NextResponse.json(
        { error: "Forbidden: you cannot reset this user's password" },
        { status: 403 }
      );
    }

    const passwordHash = await hashPassword(newPassword);

    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: target.id },
        data: {
          passwordHash,
          mustChangePassword: true,
        },
      });

      const revoked = await tx.session.deleteMany({
        where: { userId: target.id },
      });

      await writeAuditLog(
        {
          actorId: actor.id,
          entityType: "User",
          entityId: target.id,
          action: "USER_PASSWORD_RESET",
          squadId: target.squadId,
          metadata: {
            targetUsername: target.username,
            revokedSessions: revoked.count,
          },
        },
        tx
      );
    });

    return NextResponse.json(
      { ok: true, userId: target.id, mustChangePassword: true },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
