import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import {
  APPLICATION_DETAIL_SELECT,
  buildApplicationSearchText,
  parseStoredDossierBlocks,
} from "@/lib/dossier-search";
import {
  assertSquadAccess,
  canEditApplication,
  canManageApplicationAccess,
  handleApiError,
  requireSession,
} from "@/lib/rbac";
import { updateAppSchema } from "@/lib/validation";

class VersionConflictError extends Error {
  readonly currentVersion: number;

  constructor(currentVersion: number) {
    super("Version conflict: application dossier was modified by another user.");
    this.name = "VersionConflictError";
    this.currentVersion = currentVersion;
  }
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireSession(req);
    const { id } = await context.params;

    const app = await db.application.findUnique({
      where: { id },
      select: APPLICATION_DETAIL_SELECT,
    });

    if (!app) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    assertSquadAccess(user, app.squadId);

    const canManageAccess = canManageApplicationAccess(user, app);
    const isArchived = app.archivedAt !== null || app.status === "ARCHIVED";
    const canEdit = isArchived ? canManageAccess : canEditApplication(user, app);

    return NextResponse.json(
      {
        app: {
          ...app,
          canEdit,
          canManageAccess,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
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

    const payload = updateAppSchema.parse(rawBody);

    if (payload.dossierBlocks) {
      const ids = payload.dossierBlocks.map((b) => b.id);
      if (new Set(ids).size !== ids.length) {
        return NextResponse.json(
          { error: "Duplicate dossier block IDs are not allowed" },
          { status: 400 }
        );
      }
    }

    const existing = await db.application.findUnique({
      where: { id },
      select: {
        id: true,
        code: true,
        name: true,
        aliases: true,
        summary: true,
        squadId: true,
        ownerTeamLeadId: true,
        sme1Id: true,
        sme2Id: true,
        status: true,
        criticality: true,
        dossierBlocks: true,
        version: true,
        archivedAt: true,
        editors: {
          select: { userId: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    assertSquadAccess(user, existing.squadId);

    const canManageAccess = canManageApplicationAccess(user, existing);
    const canEdit = canEditApplication(user, existing);

    if (!canEdit) {
      return NextResponse.json(
        { error: "Forbidden: you do not have edit permissions for this application" },
        { status: 403 }
      );
    }

    const isArchived =
      existing.archivedAt !== null || existing.status === "ARCHIVED";
    if (isArchived && !canManageAccess) {
      return NextResponse.json(
        {
          error:
            "Forbidden: archived applications can only be modified by Admin or the Squad Team Lead",
        },
        { status: 403 }
      );
    }

    const attemptsGovernanceChange =
      payload.code !== undefined ||
      payload.sme1Id !== undefined ||
      payload.sme2Id !== undefined ||
      payload.status !== undefined ||
      payload.criticality !== undefined;

    if (attemptsGovernanceChange && !canManageAccess) {
      return NextResponse.json(
        {
          error:
            "Forbidden: only Admin or the Squad Team Lead can modify code, status, criticality, or SME assignments",
        },
        { status: 403 }
      );
    }

    const nextSme1Id =
      payload.sme1Id !== undefined ? payload.sme1Id : existing.sme1Id;
    const nextSme2Id =
      payload.sme2Id !== undefined ? payload.sme2Id : existing.sme2Id;

    if (nextSme1Id && nextSme2Id && nextSme1Id === nextSme2Id) {
      return NextResponse.json(
        { error: "SME 1 and SME 2 cannot be the same user" },
        { status: 400 }
      );
    }

    if (payload.sme1Id !== undefined || payload.sme2Id !== undefined) {
      const smeIdsToCheck = [nextSme1Id, nextSme2Id].filter(
        (uid): uid is string => Boolean(uid)
      );
      if (smeIdsToCheck.length > 0) {
        const validSmes = await db.user.findMany({
          where: {
            id: { in: smeIdsToCheck },
            squadId: existing.squadId,
            isActive: true,
          },
          select: { id: true },
        });
        if (validSmes.length !== smeIdsToCheck.length) {
          return NextResponse.json(
            {
              error:
                "Assigned SME 1 / SME 2 must be active members of this application's squad",
            },
            { status: 400 }
          );
        }
      }
    }

    const normalizedBlocks = payload.dossierBlocks
      ? [...payload.dossierBlocks]
          .sort((a, b) => a.order - b.order)
          .map((block, index) => ({ ...block, order: index }))
      : undefined;

    const nextCode = payload.code ?? existing.code;
    const nextName = payload.name ?? existing.name;
    const nextAliases = payload.aliases ?? existing.aliases;
    const nextSummary =
      payload.summary !== undefined ? payload.summary : existing.summary;
    const blocksForSearch =
      normalizedBlocks ?? parseStoredDossierBlocks(existing.dossierBlocks);

    const nextSearchText = buildApplicationSearchText(
      {
        code: nextCode,
        name: nextName,
        aliases: nextAliases,
        summary: nextSummary,
      },
      blocksForSearch
    );

    const nextStatus = payload.status ?? existing.status;
    let nextArchivedAt = existing.archivedAt;
    if (payload.status !== undefined) {
      if (payload.status === "ARCHIVED" && !existing.archivedAt) {
        nextArchivedAt = new Date();
      } else if (payload.status !== "ARCHIVED" && existing.archivedAt) {
        nextArchivedAt = null;
      }
    }

    const updated = await db.$transaction(async (tx) => {
      const result = await tx.application.updateMany({
        where: {
          id: existing.id,
          version: payload.version,
        },
        data: {
          ...(payload.code !== undefined ? { code: payload.code } : {}),
          ...(payload.name !== undefined ? { name: payload.name } : {}),
          ...(payload.aliases !== undefined ? { aliases: payload.aliases } : {}),
          ...(payload.summary !== undefined ? { summary: payload.summary } : {}),
          ...(payload.sme1Id !== undefined ? { sme1Id: payload.sme1Id } : {}),
          ...(payload.sme2Id !== undefined ? { sme2Id: payload.sme2Id } : {}),
          ...(payload.status !== undefined
            ? { status: nextStatus, archivedAt: nextArchivedAt }
            : {}),
          ...(payload.criticality !== undefined
            ? { criticality: payload.criticality }
            : {}),
          ...(normalizedBlocks !== undefined
            ? {
                dossierBlocks: normalizedBlocks,
                dossierBlockCount: normalizedBlocks.length,
              }
            : {}),
          searchText: nextSearchText,
          updatedById: user.id,
          version: { increment: 1 },
        },
      });

      if (result.count === 0) {
        const latest = await tx.application.findUnique({
          where: { id: existing.id },
          select: { version: true },
        });
        throw new VersionConflictError(latest?.version ?? existing.version);
      }

      const fresh = await tx.application.findUniqueOrThrow({
        where: { id: existing.id },
        select: APPLICATION_DETAIL_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "Application",
          entityId: fresh.id,
          action: "APP_UPDATED",
          squadId: fresh.squadId,
          metadata: {
            previousVersion: payload.version,
            newVersion: fresh.version,
            updatedFields: Object.keys(payload).filter((k) => k !== "version"),
          },
        },
        tx
      );

      return fresh;
    });

    const freshCanManage = canManageApplicationAccess(user, updated);
    const freshArchived =
      updated.archivedAt !== null || updated.status === "ARCHIVED";
    const freshCanEdit = freshArchived
      ? freshCanManage
      : canEditApplication(user, updated);

    return NextResponse.json(
      {
        app: {
          ...updated,
          canEdit: freshCanEdit,
          canManageAccess: freshCanManage,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof VersionConflictError) {
      return NextResponse.json(
        {
          error:
            "Version conflict: this dossier was updated by another user. Reload the latest version before saving.",
          currentVersion: error.currentVersion,
        },
        { status: 409 }
      );
    }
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
