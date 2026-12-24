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
import {
  appProjectStatusSchema,
  createAppProjectSchema,
} from "@/lib/validation";
import { normalizeWibDate } from "@/lib/week";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireSession(req);
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);

    const app = await db.application.findUnique({
      where: { id },
      select: { id: true, squadId: true },
    });

    if (!app) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    assertSquadAccess(user, app.squadId);

    const statusParam = searchParams.get("status")?.trim() || undefined;
    const q = searchParams.get("q")?.trim() || undefined;
    const includeArchivedParam = searchParams.get("includeArchived") === "true";
    const canSeeArchived =
      (user.role === "ADMIN" || user.role === "TEAM_LEAD") &&
      includeArchivedParam;

    const where: Prisma.AppProjectWhereInput = {
      applicationId: app.id,
      ...(canSeeArchived ? {} : { archivedAt: null }),
    };

    if (statusParam) {
      const parsed = appProjectStatusSchema.safeParse(statusParam);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid project status filter" },
          { status: 400 }
        );
      }
      where.status = parsed.data;
    }

    if (q) {
      where.OR = [
        { code: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    const rows = await db.appProject.findMany({
      where,
      orderBy: [{ archivedAt: "asc" }, { updatedAt: "desc" }],
      select: APP_PROJECT_SELECT,
    });

    const projects = rows.map((p) => ({
      ...p,
      links: parseProjectLinks(p.links),
      activityCount: p._count.activities,
    }));

    return NextResponse.json({ projects }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireSession(req);
    const { id } = await context.params;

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
            "Forbidden: only Admin, owning Team Lead, SME 1/2, or delegated editors can create projects for this application",
        },
        { status: 403 }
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

    const payload = createAppProjectSchema.parse(rawBody);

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

    const created = await db.$transaction(async (tx) => {
      const proj = await tx.appProject.create({
        data: {
          applicationId: app.id,
          squadId: app.squadId,
          code: payload.code,
          name: payload.name,
          description: payload.description ?? null,
          status: payload.status,
          startDate: payload.startDate ? normalizeWibDate(payload.startDate) : null,
          targetDate: payload.targetDate
            ? normalizeWibDate(payload.targetDate)
            : null,
          liveDate: payload.liveDate ? normalizeWibDate(payload.liveDate) : null,
          leadUserId: payload.leadUserId ?? null,
          notes: payload.notes ?? null,
          links: payload.links,
          createdById: user.id,
          updatedById: user.id,
        },
        select: APP_PROJECT_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "AppProject",
          entityId: proj.id,
          action: "APP_PROJECT_CREATED",
          squadId: proj.squadId,
          metadata: {
            applicationId: app.id,
            appCode: app.code,
            code: proj.code,
            name: proj.name,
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
          ...created,
          links: parseProjectLinks(created.links),
          activityCount: created._count.activities,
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
        { error: "Project code already exists" },
        { status: 409 }
      );
    }
    return handleApiError(error);
  }
}
