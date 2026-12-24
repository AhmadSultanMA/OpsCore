import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  AppWindow,
  ArrowUpRight,
  CheckSquare,
  FileBarChart2,
  Flame,
  MessageSquareWarning,
  Users,
} from "lucide-react";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getWibWeekInfo } from "@/lib/week";
import { Badge } from "@/components/ui/Badge";
import {
  ActivityCategoryBadge,
  ActivityStatusBadge,
} from "@/components/activities/StatusBadge";
import {
  HighlightBadge,
  WeeklyStatusBadge,
  WeeklyUpdatedBadge,
} from "@/components/weekly/HighlightBadge";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const { user } = session;
  const currentWibWeek = getWibWeekInfo(new Date());

  // 1. ADMIN (Department Head — Pak Suhendra): 4-Squad Operational Overview
  if (user.role === "ADMIN") {
    const [squads, activeUserCount, pendingReports, recentHighlights] =
      await Promise.all([
        db.squad.findMany({
          where: { isActive: true },
          orderBy: { code: "asc" },
          select: {
            id: true,
            code: true,
            name: true,
            unit: { select: { code: true, name: true } },
            teamLead: { select: { displayName: true, username: true } },
            members: {
              where: { isActive: true },
              select: { id: true },
            },
            applications: {
              where: { archivedAt: null, status: { not: "ARCHIVED" } },
              select: { id: true },
            },
            weeklyReports: {
              where: { status: "SUBMITTED" },
              select: { id: true },
            },
          },
        }),
        db.user.count({ where: { isActive: true } }),
        db.weeklyReport.findMany({
          where: { status: "SUBMITTED" },
          orderBy: { submittedAt: "asc" },
          select: {
            id: true,
            weekKey: true,
            periodLabel: true,
            executiveSummary: true,
            submissionCount: true,
            updateNote: true,
            squad: { select: { code: true, name: true } },
            submittedBy: { select: { displayName: true } },
            items: {
              select: { id: true, isHighlight: true, addedInRound: true },
            },
          },
        }),
        db.weeklyReportItem.findMany({
          where: { isHighlight: true },
          orderBy: { updatedAt: "desc" },
          take: 5,
          select: {
            id: true,
            weeklyReportId: true,
            highlightReason: true,
            statusThisWeek: true,
            application: { select: { code: true } },
            weeklyReport: {
              select: {
                weekKey: true,
                status: true,
                squad: { select: { code: true } },
              },
            },
            dailyActivity: {
              select: { title: true, isSelfApproved: true },
            },
          },
        }),
      ]);

    const highlightCountsBySquad = await db.weeklyReportItem.groupBy({
      by: ["weeklyReportId"],
      where: { isHighlight: true },
      _count: { _all: true },
    });

    const reportIds = highlightCountsBySquad.map((g) => g.weeklyReportId);
    const reportsForGroup =
      reportIds.length > 0
        ? await db.weeklyReport.findMany({
            where: { id: { in: reportIds } },
            select: { id: true, squadId: true },
          })
        : [];
    const squadByReport = new Map(
      reportsForGroup.map((r) => [r.id, r.squadId])
    );
    const highlightsPerSquad = new Map<string, number>();
    for (const g of highlightCountsBySquad) {
      const sqId = squadByReport.get(g.weeklyReportId);
      if (sqId) {
        highlightsPerSquad.set(
          sqId,
          (highlightsPerSquad.get(sqId) ?? 0) + g._count._all
        );
      }
    }

    const totalApps = squads.reduce(
      (sum, sq) => sum + sq.applications.length,
      0
    );
    const totalHighlights = Array.from(highlightsPerSquad.values()).reduce(
      (a, b) => a + b,
      0
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
              Department Operations Overview
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
              Current week: <span className="font-mono">{currentWibWeek.weekKey}</span>{" "}
              · {squads.length} active squads · {totalApps} active applications ·{" "}
              {pendingReports.length} weekly{" "}
              {pendingReports.length === 1 ? "report" : "reports"} awaiting review ·{" "}
              {totalHighlights} flagged{" "}
              {totalHighlights === 1 ? "highlight" : "highlights"} ·{" "}
              {activeUserCount} active accounts
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/apps"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <AppWindow className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>Applications</span>
            </Link>
            <Link
              href="/admin/users"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <Users className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>Manage Users</span>
            </Link>
          </div>
        </div>

        {/* 4-Squad Matrix Table */}
        <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">
              4-Squad Portfolio &amp; Reporting Matrix
            </h3>
            <span className="text-xs text-slate-500">
              Scoped across EIAS, BCOS, and RAS
            </span>
          </div>
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-5 py-3">Squad / Unit</th>
                <th className="px-5 py-3">Team Lead</th>
                <th className="px-5 py-3 text-right">Active Members</th>
                <th className="px-5 py-3 text-right">Active Apps</th>
                <th className="px-5 py-3 text-right">Pending Weekly</th>
                <th className="px-5 py-3 text-right">Highlights</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 tabular-nums">
              {squads.map((sq) => {
                const sqHighlights = highlightsPerSquad.get(sq.id) ?? 0;
                const sqPending = sq.weeklyReports.length;

                return (
                  <tr key={sq.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-teal-900">
                          {sq.code}
                        </span>
                        <Badge variant="neutral" size="sm">
                          {sq.unit.code}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">{sq.name}</p>
                    </td>
                    <td className="px-5 py-3 font-medium text-slate-800">
                      {sq.teamLead?.displayName ?? "Unassigned"}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-slate-700">
                      {sq.members.length}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-slate-800 font-semibold">
                      {sq.applications.length}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {sqPending > 0 ? (
                        <Badge variant="info" size="sm">
                          {sqPending} awaiting review
                        </Badge>
                      ) : (
                        <span className="text-xs text-slate-400">0</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {sqHighlights > 0 ? (
                        <Badge variant="danger" size="sm">
                          {sqHighlights} flagged
                        </Badge>
                      ) : (
                        <span className="text-xs text-slate-400">0</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Pending Weekly Approvals */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileBarChart2
                  className="h-4 w-4 text-teal-700"
                  aria-hidden="true"
                />
                <h3 className="text-sm font-semibold text-slate-900">
                  Weekly Reports Awaiting Sign-Off ({pendingReports.length})
                </h3>
              </div>
              <Link
                href="/weekly"
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                All reports
              </Link>
            </div>

            {pendingReports.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                No submitted weekly reports are currently waiting for review.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingReports.map((rep) => {
                  const newCount =
                    rep.submissionCount > 1
                      ? rep.items.filter(
                          (i) => i.addedInRound === rep.submissionCount
                        ).length
                      : 0;

                  return (
                    <div
                      key={rep.id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-teal-900">
                            {rep.squad.code}
                          </span>
                          <span className="font-mono text-xs text-slate-600">
                            {rep.weekKey}
                          </span>
                          <WeeklyUpdatedBadge
                            submissionCount={rep.submissionCount}
                            newItemsCount={newCount}
                            status="SUBMITTED"
                          />
                          {rep.items.some((i) => i.isHighlight) && (
                            <HighlightBadge />
                          )}
                        </div>
                        <p className="mt-1 text-sm font-medium text-slate-900">
                          {rep.periodLabel}
                        </p>
                        {rep.submissionCount > 1 && rep.updateNote && (
                          <p className="mt-0.5 line-clamp-1 text-xs font-medium text-sky-900">
                            Update note: {rep.updateNote}
                          </p>
                        )}
                        {rep.executiveSummary && (
                          <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                            {rep.executiveSummary}
                          </p>
                        )}
                      </div>
                      <Link
                        href={`/weekly/${rep.id}`}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-teal-700 bg-teal-700 px-3 text-xs font-medium text-white hover:bg-teal-800"
                      >
                        <span>
                          {rep.submissionCount > 1 ? "Review Update" : "Review"}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Flagged Highlights */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-rose-600" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Flagged Executive Highlights ({recentHighlights.length})
                </h3>
              </div>
              <Link
                href="/highlights"
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                Open feed
              </Link>
            </div>

            {recentHighlights.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                No critical highlights flagged across squads.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentHighlights.map((h) => (
                  <Link
                    key={h.id}
                    href={`/weekly/${h.weeklyReportId}`}
                    className="block py-3 first:pt-0 last:pb-0 hover:bg-slate-50/70 rounded-lg px-2 -mx-2 transition-colors"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold text-teal-900">
                        {h.weeklyReport.squad.code}
                      </span>
                      <span className="font-mono text-xs text-slate-500">
                        {h.weeklyReport.weekKey}
                      </span>
                      {h.application && (
                        <Badge variant="neutral" size="sm" className="font-mono">
                          {h.application.code}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-900">
                      {h.dailyActivity?.title ?? "Weekly Highlight"}
                    </p>
                    {h.highlightReason && (
                      <p className="mt-0.5 text-xs text-rose-800">
                        {h.highlightReason}
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  const squadId = user.squadId ?? "__NONE__";

  // 2. TEAM_LEAD: Pending Daily Approvals + Current Week Report Status + Squad Apps
  if (user.role === "TEAM_LEAD") {
    const [
      squadAppCount,
      squadMemberCount,
      pendingSubmissions,
      currentWeekReport,
      recentSquadHighlights,
    ] = await Promise.all([
      db.application.count({
        where: {
          squadId,
          archivedAt: null,
          status: { not: "ARCHIVED" },
        },
      }),
      db.user.count({
        where: { squadId, isActive: true },
      }),
      db.dailyActivity.findMany({
        where: { squadId, status: "SUBMITTED" },
        orderBy: { submittedAt: "asc" },
        take: 6,
        select: {
          id: true,
          activityDate: true,
          title: true,
          category: true,
          progressPct: true,
          createdById: true,
          createdBy: { select: { displayName: true } },
          application: { select: { code: true } },
        },
      }),
      db.weeklyReport.findUnique({
        where: {
          squadId_weekKey: {
            squadId,
            weekKey: currentWibWeek.weekKey,
          },
        },
        select: {
          id: true,
          weekKey: true,
          periodLabel: true,
          status: true,
          reviewComment: true,
          _count: { select: { items: true } },
        },
      }),
      db.weeklyReportItem.findMany({
        where: {
          isHighlight: true,
          weeklyReport: { squadId },
        },
        orderBy: { updatedAt: "desc" },
        take: 4,
        select: {
          id: true,
          weeklyReportId: true,
          highlightReason: true,
          application: { select: { code: true } },
          weeklyReport: { select: { weekKey: true } },
          dailyActivity: { select: { title: true } },
        },
      }),
    ]);

    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
              {user.squad?.code ?? "Squad"} Operations Overview
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
              {user.squad?.name} · Current week:{" "}
              <span className="font-mono">{currentWibWeek.weekKey}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/approvals"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-teal-700 bg-teal-700 px-3.5 text-sm font-medium text-white hover:bg-teal-800"
            >
              <CheckSquare className="h-4 w-4" aria-hidden="true" />
              <span>Review Approvals ({pendingSubmissions.length})</span>
            </Link>
            <Link
              href={
                currentWeekReport
                  ? `/weekly/${currentWeekReport.id}`
                  : "/weekly"
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <FileBarChart2 className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>Weekly Report</span>
            </Link>
          </div>
        </div>

        {/* Compact Operational Status Strip */}
        <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <Link
            href="/approvals"
            className="p-4 hover:bg-slate-50 transition-colors"
          >
            <p className="text-xs font-medium text-slate-500">
              Pending Daily Approvals
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {pendingSubmissions.length}
            </p>
          </Link>

          <Link
            href={
              currentWeekReport ? `/weekly/${currentWeekReport.id}` : "/weekly"
            }
            className="p-4 hover:bg-slate-50 transition-colors"
          >
            <p className="text-xs font-medium text-slate-500">
              {currentWibWeek.weekKey} Weekly Report
            </p>
            <div className="mt-1.5">
              {currentWeekReport ? (
                <WeeklyStatusBadge status={currentWeekReport.status} />
              ) : (
                <Badge variant="neutral" size="md">
                  Not Generated Yet
                </Badge>
              )}
            </div>
          </Link>

          <Link href="/apps" className="p-4 hover:bg-slate-50 transition-colors">
            <p className="text-xs font-medium text-slate-500">
              Active Squad Applications
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {squadAppCount}
            </p>
          </Link>

          <Link
            href="/team/members"
            className="p-4 hover:bg-slate-50 transition-colors"
          >
            <p className="text-xs font-medium text-slate-500">
              Active Squad Members
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {squadMemberCount}
            </p>
          </Link>
        </section>

        {currentWeekReport?.status === "REVISION_REQUESTED" &&
          currentWeekReport.reviewComment && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <div className="flex items-start gap-2.5">
                <MessageSquareWarning
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">
                    {currentWeekReport.weekKey} Weekly Report Returned by Dept
                    Head
                  </p>
                  <p className="mt-0.5 text-xs text-amber-900">
                    {currentWeekReport.reviewComment}
                  </p>
                </div>
              </div>
              <Link
                href={`/weekly/${currentWeekReport.id}`}
                className="shrink-0 text-xs font-semibold text-amber-950 underline"
              >
                Open Report
              </Link>
            </div>
          )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Pending Daily Submissions ({pendingSubmissions.length})
              </h3>
              <Link
                href="/approvals"
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                Open queue
              </Link>
            </div>

            {pendingSubmissions.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                All submitted daily logs in your squad have been reviewed.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingSubmissions.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {item.activityDate.toISOString().slice(0, 10)}
                        </span>
                        {item.application && (
                          <span className="font-mono text-xs font-semibold text-teal-900">
                            {item.application.code}
                          </span>
                        )}
                        <ActivityCategoryBadge category={item.category} />
                      </div>
                      <p className="mt-0.5 truncate text-sm font-medium text-slate-900">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.createdById === user.id
                          ? "Your log (requires Self-Approve)"
                          : `By ${item.createdBy.displayName}`}
                      </p>
                    </div>
                    <Link
                      href="/approvals"
                      className="text-xs font-medium text-teal-700 hover:underline shrink-0"
                    >
                      Review
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Squad Highlights ({recentSquadHighlights.length})
              </h3>
              <Link
                href="/highlights"
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                View all
              </Link>
            </div>

            {recentSquadHighlights.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                Flag critical items inside your weekly rollup to surface them
                for Department Head review.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentSquadHighlights.map((h) => (
                  <Link
                    key={h.id}
                    href={`/weekly/${h.weeklyReportId}`}
                    className="block py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-slate-500">
                        {h.weeklyReport.weekKey}
                      </span>
                      {h.application && (
                        <Badge variant="neutral" size="sm" className="font-mono">
                          {h.application.code}
                        </Badge>
                      )}
                      <HighlightBadge />
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-900">
                      {h.dailyActivity?.title ?? "Weekly Highlight"}
                    </p>
                    {h.highlightReason && (
                      <p className="mt-0.5 text-xs text-rose-800">
                        {h.highlightReason}
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // 3. OFFICER: Squad App Count, Own Draft/Returned Activities, Quick Links
  const [squadAppCount, squadTotalActivities, myActionItems] =
    await Promise.all([
      db.application.count({
        where: {
          squadId,
          archivedAt: null,
          status: { not: "ARCHIVED" },
        },
      }),
      db.dailyActivity.count({ where: { squadId } }),
      db.dailyActivity.findMany({
        where: {
          squadId,
          createdById: user.id,
          status: { in: ["DRAFT", "REVISION_REQUESTED"] },
        },
        orderBy: { updatedAt: "desc" },
        take: 10,
        select: {
          id: true,
          activityDate: true,
          weekKey: true,
          title: true,
          category: true,
          status: true,
          progressPct: true,
          reviewComment: true,
          application: { select: { code: true } },
        },
      }),
    ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
            {user.squad?.code ?? "Squad"} Workspace
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
            Welcome, {user.displayName} · {user.squad?.name} ·{" "}
            <span className="font-mono">{currentWibWeek.weekKey}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/activities"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-teal-700 bg-teal-700 px-3.5 text-sm font-medium text-white hover:bg-teal-800"
          >
            <Activity className="h-4 w-4" aria-hidden="true" />
            <span>Open Squad Activities</span>
          </Link>
          <Link
            href="/apps"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            <AppWindow className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Squad Applications ({squadAppCount})</span>
          </Link>
        </div>
      </div>

      {/* Compact Scope Strip */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <Link href="/apps" className="p-4 hover:bg-slate-50 transition-colors">
          <p className="text-xs font-medium text-slate-500">
            Squad Applications
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {squadAppCount}
          </p>
        </Link>

        <Link
          href="/activities"
          className="p-4 hover:bg-slate-50 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">
            My Draft &amp; Returned Logs
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {myActionItems.length}
          </p>
        </Link>

        <Link
          href="/activities"
          className="p-4 hover:bg-slate-50 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500">
            Total Squad Activities
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {squadTotalActivities}
          </p>
        </Link>
      </section>

      {/* Draft & Returned Items */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            My Draft &amp; Revision-Requested Activities ({myActionItems.length})
          </h3>
          <Link
            href="/activities"
            className="text-xs font-medium text-teal-700 hover:underline"
          >
            Manage in Squad Activities
          </Link>
        </div>

        {myActionItems.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
            You have no pending drafts or returned activities. Log new daily
            work in Squad Activities.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {myActionItems.map((item) => (
              <div key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {item.activityDate.toISOString().slice(0, 10)} ·{" "}
                      {item.weekKey}
                    </span>
                    {item.application && (
                      <span className="font-mono text-xs font-semibold text-teal-900">
                        {item.application.code}
                      </span>
                    )}
                    <ActivityCategoryBadge category={item.category} />
                    <ActivityStatusBadge status={item.status} />
                  </div>
                  <Link
                    href="/activities"
                    className="text-xs font-medium text-teal-700 hover:underline"
                  >
                    Edit &amp; Submit
                  </Link>
                </div>

                <p className="text-sm font-medium text-slate-900">{item.title}</p>

                {item.status === "REVISION_REQUESTED" && item.reviewComment && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs text-amber-950">
                    <MessageSquareWarning
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>Revision note:</strong> {item.reviewComment}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
