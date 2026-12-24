import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { APPLICATION_LIST_SELECT } from "@/lib/dossier-search";
import { isProjectActive } from "@/lib/project-helpers";
import {
  canEditApplication,
  canManageApplicationAccess,
} from "@/lib/rbac";
import { appStatusSchema } from "@/lib/validation";
import { AppsDirectory } from "@/components/apps/AppsDirectory";
import type { AppListItem } from "@/components/apps/AppCard";
import type { SquadWithLeadOption } from "@/components/apps/CreateAppModal";

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ squadId?: string; status?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { user } = session;
  const query = await searchParams;
  const isAdmin = user.role === "ADMIN";
  const isTeamLead = user.role === "TEAM_LEAD";
  const canSeeArchived = isAdmin || isTeamLead;

  const rawStatus = query.status?.trim().toUpperCase();
  const parsedStatus = rawStatus ? appStatusSchema.safeParse(rawStatus) : null;
  const initialStatusFilter =
    parsedStatus?.success &&
    (parsedStatus.data !== "ARCHIVED" || canSeeArchived)
      ? parsedStatus.data
      : "ALL";

  const rawSquadId = query.squadId?.trim();
  const requestedAdminSquadId =
    isAdmin && rawSquadId && rawSquadId !== "ALL" ? rawSquadId : undefined;
  const effectiveSquadId = isAdmin
    ? requestedAdminSquadId
    : user.squadId ?? undefined;

  const [rawSquads, rawApps] = await Promise.all([
    isAdmin
      ? db.squad.findMany({
          where: { isActive: true },
          orderBy: { code: "asc" },
          select: {
            id: true,
            code: true,
            name: true,
            unit: { select: { code: true } },
            teamLead: {
              select: {
                id: true,
                username: true,
                displayName: true,
                isActive: true,
              },
            },
          },
        })
      : isTeamLead && user.squadId
        ? db.squad.findMany({
            where: { id: user.squadId, isActive: true },
            select: {
              id: true,
              code: true,
              name: true,
              unit: { select: { code: true } },
              teamLead: {
                select: {
                  id: true,
                  username: true,
                  displayName: true,
                  isActive: true,
                },
              },
            },
          })
        : Promise.resolve([]),
    !isAdmin && !user.squadId
      ? Promise.resolve([])
      : db.application.findMany({
          where: {
            ...(effectiveSquadId ? { squadId: effectiveSquadId } : {}),
            ...(initialStatusFilter === "ARCHIVED"
              ? { status: "ARCHIVED" }
              : initialStatusFilter !== "ALL"
                ? { archivedAt: null, status: initialStatusFilter }
                : { archivedAt: null, status: { not: "ARCHIVED" } }),
          },
          orderBy: [{ criticality: "asc" }, { name: "asc" }],
          select: APPLICATION_LIST_SELECT,
        }),
  ]);

  const validSquadIds = new Set(rawSquads.map((s) => s.id));
  const initialSquadFilter =
    requestedAdminSquadId && validSquadIds.has(requestedAdminSquadId)
      ? requestedAdminSquadId
      : "ALL";

  const initialApps: AppListItem[] = rawApps.map((app) => {
    const canManageAccess = canManageApplicationAccess(user, app);
    const isArchived = app.archivedAt !== null || app.status === "ARCHIVED";
    const canEdit = isArchived ? canManageAccess : canEditApplication(user, app);

    return {
      id: app.id,
      code: app.code,
      name: app.name,
      aliases: app.aliases,
      summary: app.summary,
      squadId: app.squadId,
      status: app.status,
      criticality: app.criticality,
      version: app.version,
      archivedAt: app.archivedAt ? app.archivedAt.toISOString() : null,
      blockCount: app.dossierBlockCount,
      projectCount: app.projects.length,
      activeProjectCount: app.projects.filter((p) =>
        isProjectActive(p.status, p.archivedAt)
      ).length,
      matchedProjects: [],
      squad: app.squad,
      ownerTeamLead: app.ownerTeamLead,
      sme1: app.sme1,
      sme2: app.sme2,
      extraEditorsCount: app.editors.length,
      canEdit,
      canManageAccess,
    };
  });

  const squads: SquadWithLeadOption[] = rawSquads.map((sq) => ({
    id: sq.id,
    code: sq.code,
    name: sq.name,
    unitCode: sq.unit.code,
    teamLead: sq.teamLead,
  }));

  const ownSquadLabel = isAdmin
    ? "All Teams"
    : user.squad
      ? `${user.squad.code} · ${user.squad.name}`
      : "Unassigned Team";

  return (
    <AppsDirectory
      userRole={user.role}
      currentUser={{
        id: user.id,
        username: user.username,
        displayName: user.displayName,
      }}
      ownSquadLabel={ownSquadLabel}
      initialApps={initialApps}
      squads={squads}
      initialSquadFilter={initialSquadFilter}
      initialStatusFilter={initialStatusFilter}
    />
  );
}
