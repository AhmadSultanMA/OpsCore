"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Activity, ArrowUpRight } from "lucide-react";
import type { ActivityCategory, ActivityStatus } from "@prisma/client";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  ActivityCategoryBadge,
  ActivityStatusBadge,
} from "@/components/activities/StatusBadge";
import type { AppProjectRecord } from "./AppProjectsTab";

export interface AppScopedActivityItem {
  id: string;
  activityDate: string;
  weekKey: string;
  category: ActivityCategory;
  title: string;
  ticketRef: string | null;
  progressPct: number;
  status: ActivityStatus;
  isSelfApproved: boolean;
  revisionCount: number;
  projectId: string | null;
  project: { id: string; code: string; name: string } | null;
  pics: Array<{ user: { displayName: string } }>;
}

export interface AppActivitiesTabProps {
  appCode: string;
  activities: AppScopedActivityItem[];
  projects: AppProjectRecord[];
}

export function AppActivitiesTab({
  appCode,
  activities,
  projects,
}: AppActivitiesTabProps) {
  const [projectFilter, setProjectFilter] = useState("ALL");

  const filtered = useMemo(() => {
    if (projectFilter === "ALL") return activities;
    if (projectFilter === "GENERAL") {
      return activities.filter((a) => !a.projectId);
    }
    return activities.filter((a) => a.projectId === projectFilter);
  }, [activities, projectFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="app-act-project-filter"
            className="text-xs font-semibold text-slate-700"
          >
            Project / Phase:
          </label>
          <select
            id="app-act-project-filter"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-teal-700"
          >
            <option value="ALL">All ({activities.length})</option>
            <option value="GENERAL">General / BAU (Non-Project)</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} - {p.name}
              </option>
            ))}
          </select>
        </div>

        <Link
          href="/activities"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:border-teal-600 hover:text-teal-800"
        >
          <span>Open Team Activities</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" aria-hidden="true" />}
          title="No activities logged for this filter"
          description="Log daily work in Team Activities and link it to this application (or one of its projects)."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Activity &amp; Project</th>
                <th className="px-4 py-2.5">PICs</th>
                <th className="px-4 py-2.5 text-right">Progress</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((act) => (
                <tr key={act.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 align-top whitespace-nowrap font-mono text-xs text-slate-600 tabular-nums">
                    {act.activityDate.slice(0, 10)}
                    <p className="text-[11px] text-slate-400">{act.weekKey}</p>
                  </td>
                  <td className="px-4 py-3 align-top space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ActivityCategoryBadge category={act.category} />
                      {act.project && (
                        <span className="rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-teal-900">
                          {appCode} · {act.project.code}
                        </span>
                      )}
                      {act.ticketRef && (
                        <Badge variant="neutral" size="sm" className="font-mono">
                          {act.ticketRef}
                        </Badge>
                      )}
                    </div>
                    <p className="font-medium text-slate-900">{act.title}</p>
                  </td>
                  <td className="px-4 py-3 align-top text-xs text-slate-700">
                    {act.pics.map((p) => p.user.displayName).join(", ")}
                  </td>
                  <td className="px-4 py-3 align-top text-right font-mono text-xs font-semibold text-teal-800 tabular-nums">
                    {act.progressPct}%
                  </td>
                  <td className="px-4 py-3 align-top">
                    <ActivityStatusBadge
                      status={act.status}
                      isSelfApproved={act.isSelfApproved}
                      revisionCount={act.revisionCount}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
