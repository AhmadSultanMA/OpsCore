import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError, requireSession } from "@/lib/rbac";
import { changePasswordSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const session = await requireSession(req, {
      allowMustChangePassword: true,
    });

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const { currentPassword, newPassword } = changePasswordSchema.parse(rawBody);

    const dbUser = await db.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        passwordHash: true,
        isActive: true,
        squadId: true,
      },
    });

    if (!dbUser || !dbUser.isActive) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const currentValid = await verifyPassword(currentPassword, dbUser.passwordHash);
    if (!currentValid) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 400 }
      );
    }

    const newPasswordHash = await hashPassword(newPassword);

    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: dbUser.id },
        data: {
          passwordHash: newPasswordHash,
          mustChangePassword: false,
        },
      });

      const revoked = await tx.session.deleteMany({
        where: {
          userId: dbUser.id,
          id: { not: session.sessionId },
        },
      });

      await writeAuditLog(
        {
          actorId: dbUser.id,
          entityType: "User",
          entityId: dbUser.id,
          action: "AUTH_CHANGE_PASSWORD",
          squadId: dbUser.squadId,
          metadata: { revokedOtherSessions: revoked.count },
        },
        tx
      );
    });

    return NextResponse.json(
      { ok: true, mustChangePassword: false },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
