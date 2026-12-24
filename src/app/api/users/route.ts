import { NextResponse } from "next/server";
import { Prisma, type Role } from "@prisma/client";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  assertSquadAccess,
  canManageTargetUser,
  handleApiError,
  requireRole,
} from "@/lib/rbac";
import { createUserSchema, roleSchema } from "@/lib/validation";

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

export async function GET(req: Request) {
  try {
    const { user } = await requireRole(["ADMIN", "TEAM_LEAD"], req);
    const { searchParams } = new URL(req.url);

    const requestedSquadId = searchParams.get("squadId")?.trim() || undefined;
    const requestedRole = searchParams.get("role")?.trim() || undefined;
    const activeOnly = searchParams.get("activeOnly") === "true";
    const q = searchParams.get("q")?.trim() || undefined;

    let effectiveSquadId = requestedSquadId;
    if (user.role === "TEAM_LEAD") {
      if (requestedSquadId) {
        assertSquadAccess(user, requestedSquadId);
      }
      if (!user.squadId) {
        return NextResponse.json({ users: [] }, { status: 200 });
      }
      effectiveSquadId = user.squadId;
    }

    let roleFilter: Role | undefined;
    if (requestedRole) {
      const parsed = roleSchema.safeParse(requestedRole);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid role filter" },
          { status: 400 }
        );
      }
      roleFilter = parsed.data;
    }

    const where: Prisma.UserWhereInput = {
      ...(effectiveSquadId ? { squadId: effectiveSquadId } : {}),
      ...(roleFilter ? { role: roleFilter } : {}),
      ...(activeOnly ? { isActive: true } : {}),
      ...(q
        ? {
            OR: [
              { username: { contains: q, mode: "insensitive" } },
              { displayName: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const users = await db.user.findMany({
      where,
      orderBy: [{ role: "asc" }, { displayName: "asc" }],
      select: SAFE_USER_SELECT,
    });

    return NextResponse.json({ users }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const { user: actor } = await requireRole(["ADMIN", "TEAM_LEAD"], req);

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const payload = createUserSchema.parse(rawBody);

    // TEAM_LEAD defaults to own squad when squadId is omitted, and can only create OFFICER in own squad
    const effectiveSquadId =
      payload.role === "ADMIN"
        ? null
        : actor.role === "TEAM_LEAD" && payload.squadId === undefined
          ? actor.squadId
          : payload.squadId ?? null;

    if (
      !canManageTargetUser(actor, {
        role: payload.role,
        squadId: effectiveSquadId,
      })
    ) {
      return NextResponse.json(
        {
          error:
            actor.role === "TEAM_LEAD"
              ? "Forbidden: Team Leads can only create Officer accounts in their own squad"
              : "Forbidden",
        },
        { status: 403 }
      );
    }

    if (payload.role === "ADMIN" && payload.squadId) {
      return NextResponse.json(
        { error: "Admin accounts cannot be assigned to a squad" },
        { status: 400 }
      );
    }

    if (payload.role !== "ADMIN") {
      if (!effectiveSquadId) {
        return NextResponse.json(
          { error: "Squad assignment is required for Team Lead and Officer accounts" },
          { status: 400 }
        );
      }

      const squad = await db.squad.findUnique({
        where: { id: effectiveSquadId },
        select: { id: true, isActive: true },
      });
      if (!squad || !squad.isActive) {
        return NextResponse.json(
          { error: "Selected squad does not exist or is inactive" },
          { status: 400 }
        );
      }
    }

    const passwordHash = await hashPassword(payload.password);

    const created = await db.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          username: payload.username,
          displayName: payload.displayName,
          email: payload.email ?? null,
          passwordHash,
          role: payload.role,
          squadId: effectiveSquadId,
          mustChangePassword: true,
          isActive: true,
          createdById: actor.id,
        },
        select: SAFE_USER_SELECT,
      });

      if (payload.role === "TEAM_LEAD" && effectiveSquadId) {
        await tx.squad.update({
          where: { id: effectiveSquadId },
          data: { teamLeadId: newUser.id },
        });
        await tx.application.updateMany({
          where: { squadId: effectiveSquadId },
          data: { ownerTeamLeadId: newUser.id },
        });
      }

      await writeAuditLog(
        {
          actorId: actor.id,
          entityType: "User",
          entityId: newUser.id,
          action: "USER_CREATED",
          squadId: newUser.squadId,
          metadata: {
            username: newUser.username,
            role: newUser.role,
            squadId: newUser.squadId,
          },
        },
        tx
      );

      return newUser;
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Username or email is already in use" },
        { status: 409 }
      );
    }
    return handleApiError(error);
  }
}
