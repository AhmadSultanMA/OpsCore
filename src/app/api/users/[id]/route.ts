import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import {
  canManageTargetUser,
  handleApiError,
  requireRole,
} from "@/lib/rbac";
import { updateUserSchema } from "@/lib/validation";

const SAFE_USER_SELECT = {
  id: true,
  username: true,
  displayName: true,
  email: true,
  role: true,
  squadId: true,
  mustChangePassword: true,
  isActive: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
  squad: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
} satisfies Prisma.UserSelect;

export async function PATCH(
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

    const payload = updateUserSchema.parse(rawBody);

    const target = await db.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        role: true,
        squadId: true,
        isActive: true,
        ledSquad: { select: { id: true } },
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
        { error: "Forbidden: you cannot modify this user" },
        { status: 403 }
      );
    }

    const nextRole = payload.role ?? target.role;
    const nextSquadId =
      nextRole === "ADMIN"
        ? null
        : payload.squadId !== undefined
          ? payload.squadId
          : target.squadId;
    const nextIsActive = payload.isActive ?? target.isActive;

    // Ensure TEAM_LEAD cannot promote an OFFICER or move them out of their squad
    if (
      !canManageTargetUser(actor, {
        id: target.id,
        role: nextRole,
        squadId: nextSquadId,
      })
    ) {
      return NextResponse.json(
        {
          error:
            "Forbidden: Team Leads can only manage Officer accounts within their own squad",
        },
        { status: 403 }
      );
    }

    if (nextRole === "ADMIN" && payload.squadId) {
      return NextResponse.json(
        { error: "Admin accounts cannot be assigned to a squad" },
        { status: 400 }
      );
    }

    if (nextRole !== "ADMIN") {
      if (!nextSquadId) {
        return NextResponse.json(
          { error: "Squad assignment is required for Team Lead and Officer accounts" },
          { status: 400 }
        );
      }
      const squad = await db.squad.findUnique({
        where: { id: nextSquadId },
        select: { id: true, isActive: true },
      });
      if (!squad || !squad.isActive) {
        return NextResponse.json(
          { error: "Selected squad does not exist or is inactive" },
          { status: 400 }
        );
      }
    }

    // Block deactivating or demoting the last active ADMIN
    if (
      target.role === "ADMIN" &&
      target.isActive &&
      (!nextIsActive || nextRole !== "ADMIN")
    ) {
      const otherActiveAdmins = await db.user.count({
        where: {
          role: "ADMIN",
          isActive: true,
          id: { not: target.id },
        },
      });
      if (otherActiveAdmins === 0) {
        return NextResponse.json(
          { error: "Cannot deactivate or demote the sole active Admin account" },
          { status: 400 }
        );
      }
    }

    const updated = await db.$transaction(async (tx) => {
      // Clear old Squad.teamLeadId pointer if leaving TL role, changing squad, or deactivating
      if (
        target.ledSquad &&
        (nextRole !== "TEAM_LEAD" ||
          nextSquadId !== target.ledSquad.id ||
          !nextIsActive)
      ) {
        await tx.squad.update({
          where: { id: target.ledSquad.id },
          data: { teamLeadId: null },
        });
      }

      const saved = await tx.user.update({
        where: { id: target.id },
        data: {
          ...(payload.displayName !== undefined
            ? { displayName: payload.displayName }
            : {}),
          ...(payload.email !== undefined ? { email: payload.email } : {}),
          role: nextRole,
          squadId: nextSquadId,
          isActive: nextIsActive,
        },
        select: SAFE_USER_SELECT,
      });

      if (nextRole === "TEAM_LEAD" && nextIsActive && nextSquadId) {
        await tx.squad.update({
          where: { id: nextSquadId },
          data: { teamLeadId: saved.id },
        });
        await tx.application.updateMany({
          where: { squadId: nextSquadId },
          data: { ownerTeamLeadId: saved.id },
        });
      }

      // Clean up delegated SME / AppEditor slots when deactivated or moved out of a squad
      if (!nextIsActive) {
        await tx.appEditor.deleteMany({ where: { userId: saved.id } });
        await tx.application.updateMany({
          where: { sme1Id: saved.id },
          data: { sme1Id: null },
        });
        await tx.application.updateMany({
          where: { sme2Id: saved.id },
          data: { sme2Id: null },
        });
      } else if (target.squadId && target.squadId !== nextSquadId) {
        await tx.appEditor.deleteMany({
          where: {
            userId: saved.id,
            application: { squadId: target.squadId },
          },
        });
        await tx.application.updateMany({
          where: { squadId: target.squadId, sme1Id: saved.id },
          data: { sme1Id: null },
        });
        await tx.application.updateMany({
          where: { squadId: target.squadId, sme2Id: saved.id },
          data: { sme2Id: null },
        });
      }

      let revokedSessions = 0;
      if (payload.isActive === false) {
        const deleted = await tx.session.deleteMany({
          where: { userId: saved.id },
        });
        revokedSessions = deleted.count;
      }

      await writeAuditLog(
        {
          actorId: actor.id,
          entityType: "User",
          entityId: saved.id,
          action:
            payload.isActive === false
              ? "USER_DEACTIVATED"
              : payload.isActive === true && !target.isActive
                ? "USER_REACTIVATED"
                : "USER_UPDATED",
          squadId: saved.squadId,
          metadata: {
            previousRole: target.role,
            nextRole: saved.role,
            previousSquadId: target.squadId,
            nextSquadId: saved.squadId,
            isActive: saved.isActive,
            revokedSessions,
          },
        },
        tx
      );

      return saved;
    });

    return NextResponse.json({ user: updated }, { status: 200 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Email is already in use by another account" },
        { status: 409 }
      );
    }
    return handleApiError(error);
  }
}
