import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import {
  APPLICATION_DETAIL_SELECT,
  APPLICATION_LIST_SELECT,
  buildApplicationSearchText,
} from "@/lib/dossier-search";
import { isProjectActive } from "@/lib/project-helpers";
import {
  assertSquadAccess,
  canEditApplication,
  canManageApplicationAccess,
  handleApiError,
  requireRole,
  requireSession,
} from "@/lib/rbac";
import {
  appStatusSchema,
  createAppSchema,
  criticalitySchema,
} from "@/lib/validation";

export async function GET(req: Request) {
  try {
    const { user } = await requireSession(req);
    const { searchParams } = new URL(req.url);

    const requestedSquadId = searchParams.get("squadId")?.trim() || undefined;
    const q = searchParams.get("q")?.trim() || undefined;
    const statusParam = searchParams.get("status")?.trim() || undefined;
    const criticalityParam = searchParams.get("criticality")?.trim() || undefined;
    const smeId = searchParams.get("smeId")?.trim() || undefined;
    const includeArchivedParam = searchParams.get("includeArchived") === "true";

    let effectiveSquadId = requestedSquadId;
    if (user.role !== "ADMIN") {
      if (requestedSquadId) {
        assertSquadAccess(user, requestedSquadId);
      }
      if (!user.squadId) {
        return NextResponse.json({ apps: [] }, { status: 200 });
      }
      effectiveSquadId = user.squadId;
    }

    let statusFilter: Prisma.ApplicationWhereInput["status"];
    if (statusParam) {
      const parsed = appStatusSchema.safeParse(statusParam);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid status filter" },
          { status: 400 }
        );
      }
      statusFilter = parsed.data;
    }

    let criticalityFilter: Prisma.ApplicationWhereInput["criticality"];
    if (criticalityParam) {
      const parsed = criticalitySchema.safeParse(criticalityParam);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid criticality filter" },
          { status: 400 }
        );
      }
      criticalityFilter = parsed.data;
    }

    const canSeeArchived =
      (user.role === "ADMIN" || user.role === "TEAM_LEAD") &&
      (includeArchivedParam || statusFilter === "ARCHIVED");

    const andConditions: Prisma.ApplicationWhereInput[] = [];

    if (effectiveSquadId) {
      andConditions.push({ squadId: effectiveSquadId });
    }

    if (statusFilter) {
      if (statusFilter === "ARCHIVED" && !canSeeArchived) {
        return NextResponse.json({ apps: [] }, { status: 200 });
      }
      andConditions.push({ status: statusFilter });
    } else if (!canSeeArchived) {
      andConditions.push({
        archivedAt: null,
        status: { not: "ARCHIVED" },
      });
    }

    if (criticalityFilter) {
      andConditions.push({ criticality: criticalityFilter });
    }

    if (smeId) {
      andConditions.push({
        OR: [{ sme1Id: smeId }, { sme2Id: smeId }],
      });
    }

    if (q) {
      const qLower = q.toLowerCase();
      andConditions.push({
        OR: [
          { searchText: { contains: qLower } },
          { code: { contains: q, mode: "insensitive" } },
          { name: { contains: q, mode: "insensitive" } },
          {
            projects: {
              some: {
                archivedAt: null,
                OR: [
                  { code: { contains: q, mode: "insensitive" } },
                  { name: { contains: q, mode: "insensitive" } },
                ],
              },
            },
          },
        ],
      });
    }

    const rows = await db.application.findMany({
      where: andConditions.length > 0 ? { AND: andConditions } : undefined,
      orderBy: [{ criticality: "asc" }, { name: "asc" }],
      select: APPLICATION_LIST_SELECT,
    });

    const qLower = q?.toLowerCase() ?? "";

    const apps = rows.map((app) => {
      const canManageAccess = canManageApplicationAccess(user, app);
      const isArchived = app.archivedAt !== null || app.status === "ARCHIVED";
      const canEdit = isArchived
        ? canManageAccess
        : canEditApplication(user, app);

      const projectCount = app.projects.length;
      const activeProjectCount = app.projects.filter((p) =>
        isProjectActive(p.status, p.archivedAt)
      ).length;
      const matchedProjects = qLower
        ? app.projects
            .filter(
              (p) =>
                p.code.toLowerCase().includes(qLower) ||
                p.name.toLowerCase().includes(qLower)
            )
            .slice(0, 3)
            .map((p) => ({
              id: p.id,
              code: p.code,
              name: p.name,
              status: p.status,
            }))
        : [];

      const { projects: _projects, ...rest } = app;
      void _projects;

      return {
        ...rest,
        blockCount: app.dossierBlockCount,
        extraEditorsCount: app.editors.length,
        projectCount,
        activeProjectCount,
        matchedProjects,
        canEdit,
        canManageAccess,
      };
    });

    return NextResponse.json({ apps }, { status: 200 });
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

    const payload = createAppSchema.parse(rawBody);

    const isTeamLead = actor.role === "TEAM_LEAD";
    if (isTeamLead) {
      if (!actor.squadId) {
        return NextResponse.json(
          { error: "Forbidden: no squad assigned to this Team Lead" },
          { status: 403 }
        );
      }
      assertSquadAccess(actor, payload.squadId);
    }

    const targetSquadId = isTeamLead ? actor.squadId! : payload.squadId;

    const squad = await db.squad.findUnique({
      where: { id: targetSquadId },
      select: {
        id: true,
        code: true,
        isActive: true,
        teamLeadId: true,
        teamLead: {
          select: {
            id: true,
            role: true,
            isActive: true,
          },
        },
      },
    });

    if (!squad || !squad.isActive) {
      return NextResponse.json(
        { error: "Selected squad does not exist or is inactive" },
        { status: 400 }
      );
    }

    let ownerTeamLeadId: string;
    if (isTeamLead) {
      ownerTeamLeadId = actor.id;
    } else {
      if (
        !squad.teamLeadId ||
        !squad.teamLead ||
        !squad.teamLead.isActive ||
        squad.teamLead.role !== "TEAM_LEAD"
      ) {
        return NextResponse.json(
          {
            error:
              "Selected squad has no active Team Lead assigned. Assign an active Team Lead before creating a project.",
          },
          { status: 400 }
        );
      }
      ownerTeamLeadId = squad.teamLeadId;
    }

    const sme1Id = payload.sme1Id ?? null;
    const sme2Id = payload.sme2Id ?? null;

    if (sme1Id && sme2Id && sme1Id === sme2Id) {
      return NextResponse.json(
        { error: "SME 1 and SME 2 cannot be the same user" },
        { status: 400 }
      );
    }

    const smeIdsToCheck = [sme1Id, sme2Id].filter(
      (id): id is string => Boolean(id)
    );
    if (smeIdsToCheck.length > 0) {
      const validSmes = await db.user.findMany({
        where: {
          id: { in: smeIdsToCheck },
          squadId: squad.id,
          isActive: true,
        },
        select: { id: true },
      });
      if (validSmes.length !== smeIdsToCheck.length) {
        return NextResponse.json(
          {
            error:
              "SME 1 and SME 2 must be active members of the selected squad",
          },
          { status: 400 }
        );
      }
    }

    const searchText = buildApplicationSearchText(
      {
        code: payload.code,
        name: payload.name,
        aliases: payload.aliases,
        summary: payload.summary ?? null,
      },
      []
    );

    const created = await db.$transaction(async (tx) => {
      const app = await tx.application.create({
        data: {
          code: payload.code,
          name: payload.name,
          aliases: payload.aliases,
          summary: payload.summary ?? null,
          squadId: squad.id,
          ownerTeamLeadId,
          sme1Id,
          sme2Id,
          status: payload.status,
          criticality: payload.criticality,
          dossierBlocks: [],
          dossierBlockCount: 0,
          searchText,
          archivedAt: payload.status === "ARCHIVED" ? new Date() : null,
          createdById: actor.id,
          updatedById: actor.id,
        },
        select: APPLICATION_DETAIL_SELECT,
      });

      await writeAuditLog(
        {
          actorId: actor.id,
          entityType: "Application",
          entityId: app.id,
          action: "APP_CREATED",
          squadId: app.squadId,
          metadata: {
            actorRole: actor.role,
            squadId: app.squadId,
            code: app.code,
            name: app.name,
            ownerTeamLeadId: app.ownerTeamLeadId,
            sme1Id: app.sme1Id,
            sme2Id: app.sme2Id,
          },
        },
        tx
      );

      return app;
    });

    return NextResponse.json(
      {
        app: {
          ...created,
          canEdit: true,
          canManageAccess: true,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Application code already exists" },
        { status: 409 }
      );
    }
    return handleApiError(error);
  }
}
