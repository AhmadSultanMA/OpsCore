import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActivitiesWorkspace } from "@/components/activities/ActivitiesWorkspace";
import type { ActivityRecord } from "@/components/activities/StatusBadge";

export default async function ActivitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ squadId?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { user } = session;
  const query = await searchParams;
  const isAdmin = user.role === "ADMIN";

  const rawSquadId = query.squadId?.trim();
  const requestedAdminSquadId =
    isAdmin && rawSquadId && rawSquadId !== "ALL" ? rawSquadId : undefined;
  const squadScope = isAdmin
    ? requestedAdminSquadId
    : user.squadId ?? "__NONE__";

  const [squads, total, rawActivities, apps, projects, members] =
    await Promise.all([
      isAdmin
        ? db.squad.findMany({
            where: { isActive: true },
            orderBy: { code: "asc" },
            select: { id: true, code: true, name: true },
          })
        : Promise.resolve([]),
      !isAdmin && !user.squadId
        ? Promise.resolve(0)
        : db.dailyActivity.count({
            where: squadScope ? { squadId: squadScope } : undefined,
          }),
      !isAdmin && !user.squadId
        ? Promise.resolve([])
        : db.dailyActivity.findMany({
            where: squadScope ? { squadId: squadScope } : undefined,
          orderBy: [{ activityDate: "desc" }, { updatedAt: "desc" }],
          take: 25,
          select: {
            id: true,
            squadId: true,
            applicationId: true,
            projectId: true,
            activityDate: true,
            weekKey: true,
            periodMonth: true,
            category: true,
            title: true,
            description: true,
            ticketRef: true,
            keyUpdate: true,
            nextWeekPlan: true,
            progressPct: true,
            status: true,
            createdById: true,
            submittedAt: true,
            approvedById: true,
            approvedAt: true,
            isSelfApproved: true,
            reviewComment: true,
            revisionCount: true,
            lastResubmittedAt: true,
            lastRevisionComment: true,
            resubmissionNote: true,
            version: true,
            squad: { select: { id: true, code: true, name: true } },
            application: { select: { id: true, code: true, name: true } },
            project: {
              select: { id: true, code: true, name: true, status: true },
            },
            createdBy: {
              select: { id: true, username: true, displayName: true, role: true },
            },
            approvedBy: {
              select: { id: true, username: true, displayName: true, role: true },
            },
            pics: {
              orderBy: { id: "asc" },
              select: {
                id: true,
                userId: true,
                user: {
                  select: {
                    id: true,
                    username: true,
                    displayName: true,
                    role: true,
                  },
                },
              },
            },
          },
        }),
    !isAdmin && !user.squadId
      ? Promise.resolve([])
      : db.application.findMany({
          where: {
            ...(isAdmin ? {} : { squadId: squadScope }),
            archivedAt: null,
            status: { not: "ARCHIVED" },
          },
          orderBy: { code: "asc" },
          select: { id: true, code: true, name: true, squadId: true },
        }),
    !isAdmin && !user.squadId
      ? Promise.resolve([])
      : db.appProject.findMany({
          where: {
            ...(isAdmin ? {} : { squadId: squadScope }),
            archivedAt: null,
          },
          orderBy: { code: "asc" },
          select: {
            id: true,
            applicationId: true,
            code: true,
            name: true,
            status: true,
          },
        }),
    !isAdmin && !user.squadId
      ? Promise.resolve([])
      : db.user.findMany({
          where: {
            ...(isAdmin ? { squadId: { not: null } } : { squadId: squadScope }),
            isActive: true,
          },
          orderBy: [{ role: "asc" }, { displayName: "asc" }],
          select: {
            id: true,
            username: true,
            displayName: true,
            role: true,
            squadId: true,
          },
        }),
  ]);

  const validSquadIds = new Set(squads.map((s) => s.id));
  const initialSquadFilter =
    requestedAdminSquadId && validSquadIds.has(requestedAdminSquadId)
      ? requestedAdminSquadId
      : "ALL";

  const initialActivities: ActivityRecord[] = rawActivities.map((a) => ({
    ...a,
    activityDate: a.activityDate.toISOString(),
    submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
    approvedAt: a.approvedAt ? a.approvedAt.toISOString() : null,
    lastResubmittedAt: a.lastResubmittedAt
      ? a.lastResubmittedAt.toISOString()
      : null,
  }));

  const scopeLabel = isAdmin
    ? "All Teams"
    : user.squad
      ? `${user.squad.code} · ${user.squad.name}`
      : "Unassigned Team";

  return (
    <ActivitiesWorkspace
      userRole={user.role}
      currentUserId={user.id}
      userSquadId={user.squadId}
      scopeLabel={scopeLabel}
      initialActivities={initialActivities}
      initialTotal={total}
      squads={squads}
      apps={apps}
      projects={projects}
      members={members}
      initialSquadFilter={initialSquadFilter}
    />
  );
}
