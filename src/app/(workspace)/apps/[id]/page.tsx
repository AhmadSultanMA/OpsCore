import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  APPLICATION_DETAIL_SELECT,
  parseStoredDossierBlocks,
} from "@/lib/dossier-search";
import { APP_PROJECT_SELECT, parseProjectLinks } from "@/lib/project-helpers";
import {
  canEditApplication,
  canManageApplicationAccess,
} from "@/lib/rbac";
import {
  AppDossierClient,
  type AppDossierData,
  type AppDetailTab,
} from "@/components/apps/AppDossierClient";
import type { AppProjectRecord } from "@/components/apps/AppProjectsTab";
import type { AppScopedActivityItem } from "@/components/apps/AppActivitiesTab";

export default async function ApplicationDossierPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; project?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { user } = session;

  const app = await db.application.findUnique({
    where: { id },
    select: APPLICATION_DETAIL_SELECT,
  });

  if (!app) {
    notFound();
  }

  if (user.role !== "ADMIN" && user.squadId !== app.squadId) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Cross-team access denied
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              This application dossier belongs to another team and cannot be
              viewed from your account.
            </p>
            <div className="mt-4">
              <Link
                href="/apps"
                className="text-sm font-medium text-teal-700 underline hover:text-teal-800"
              >
                Back to Applications Directory
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const canManageAccess = canManageApplicationAccess(user, app);
  const isArchived = app.archivedAt !== null || app.status === "ARCHIVED";
  const canEdit = isArchived ? canManageAccess : canEditApplication(user, app);

  const [squadMembers, rawProjects, rawActivities] = await Promise.all([
    canManageAccess || canEdit
      ? db.user.findMany({
          where: { squadId: app.squadId, isActive: true },
          orderBy: [{ role: "asc" }, { displayName: "asc" }],
          select: {
            id: true,
            username: true,
            displayName: true,
            role: true,
          },
        })
      : Promise.resolve([]),
    db.appProject.findMany({
      where: {
        applicationId: app.id,
        ...(canManageAccess ? {} : { archivedAt: null }),
      },
      orderBy: [{ archivedAt: "asc" }, { updatedAt: "desc" }],
      select: APP_PROJECT_SELECT,
    }),
    db.dailyActivity.findMany({
      where: {
        applicationId: app.id,
        squadId: app.squadId,
      },
      orderBy: [{ activityDate: "desc" }, { updatedAt: "desc" }],
      take: 50,
      select: {
        id: true,
        activityDate: true,
        weekKey: true,
        category: true,
        title: true,
        ticketRef: true,
        progressPct: true,
        status: true,
        isSelfApproved: true,
        revisionCount: true,
        projectId: true,
        project: { select: { id: true, code: true, name: true } },
        pics: {
          orderBy: { id: "asc" },
          select: {
            user: { select: { displayName: true } },
          },
        },
      },
    }),
  ]);

  const initialApp: AppDossierData = {
    id: app.id,
    code: app.code,
    name: app.name,
    aliases: app.aliases,
    summary: app.summary,
    squadId: app.squadId,
    status: app.status,
    criticality: app.criticality,
    dossierBlocks: parseStoredDossierBlocks(app.dossierBlocks),
    version: app.version,
    archivedAt: app.archivedAt ? app.archivedAt.toISOString() : null,
    updatedAt: app.updatedAt.toISOString(),
    squad: app.squad,
    ownerTeamLead: app.ownerTeamLead,
    sme1: app.sme1,
    sme2: app.sme2,
    editors: app.editors.map((e) => ({
      id: e.id,
      userId: e.userId,
      user: e.user,
    })),
    updatedBy: app.updatedBy,
    canEdit,
    canManageAccess,
  };

  const initialProjects: AppProjectRecord[] = rawProjects.map((p) => ({
    id: p.id,
    applicationId: p.applicationId,
    squadId: p.squadId,
    code: p.code,
    name: p.name,
    description: p.description,
    status: p.status,
    startDate: p.startDate ? p.startDate.toISOString().slice(0, 10) : null,
    targetDate: p.targetDate ? p.targetDate.toISOString().slice(0, 10) : null,
    liveDate: p.liveDate ? p.liveDate.toISOString().slice(0, 10) : null,
    leadUserId: p.leadUserId,
    leadUser: p.leadUser,
    notes: p.notes,
    links: parseProjectLinks(p.links),
    archivedAt: p.archivedAt ? p.archivedAt.toISOString() : null,
    activityCount: p._count.activities,
    updatedAt: p.updatedAt.toISOString(),
  }));

  const initialActivities: AppScopedActivityItem[] = rawActivities.map((a) => ({
    ...a,
    activityDate: a.activityDate.toISOString(),
  }));

  const initialTab: AppDetailTab =
    query.tab === "projects" || query.tab === "activities"
      ? query.tab
      : "dossier";

  return (
    <AppDossierClient
      initialApp={initialApp}
      squadMembers={squadMembers}
      initialProjects={initialProjects}
      initialActivities={initialActivities}
      initialTab={initialTab}
      initialProjectId={query.project ?? null}
    />
  );
}
