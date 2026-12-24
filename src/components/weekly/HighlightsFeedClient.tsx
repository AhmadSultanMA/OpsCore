"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Flame, ShieldCheck } from "lucide-react";
import type { Role, WeeklyReportStatus } from "@prisma/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { HighlightBadge, WeeklyStatusBadge } from "./HighlightBadge";

export interface HighlightFeedItem {
  id: string;
  weeklyReportId: string;
  statusThisWeek: string | null;
  nextWeekPlan: string | null;
  highlightReason: string | null;
  application: {
    id: string;
    code: string;
    name: string;
  } | null;
  weeklyReport: {
    id: string;
    weekKey: string;
    periodLabel: string;
    status: WeeklyReportStatus;
    squadId: string;
    squad: {
      id: string;
      code: string;
      name: string;
      unit: { code: string; name: string };
    };
  };
  dailyActivity: {
    id: string;
    title: string;
    ticketRef: string | null;
    progressPct: number;
    isSelfApproved: boolean;
    pics: Array<{ user: { displayName: string } }>;
  } | null;
}

export interface HighlightsFeedClientProps {
  userRole: Role;
  scopeLabel: string;
  initialHighlights: HighlightFeedItem[];
  squads: Array<{ id: string; code: string; name: string }>;
  initialSquadFilter?: string;
}

export function HighlightsFeedClient({
  userRole,
  scopeLabel,
  initialHighlights,
  squads,
  initialSquadFilter = "ALL",
}: HighlightsFeedClientProps) {
  const isAdmin = userRole === "ADMIN";
  const [squadFilter, setSquadFilter] = useState(
    isAdmin ? initialSquadFilter : "ALL"
  );
  const [weekFilter, setWeekFilter] = useState("ALL");

  const availableWeeks = useMemo(() => {
    const set = new Set(initialHighlights.map((h) => h.weeklyReport.weekKey));
    return Array.from(set).sort().reverse();
  }, [initialHighlights]);

  const filtered = useMemo(() => {
    return initialHighlights.filter((h) => {
      if (
        isAdmin &&
        squadFilter !== "ALL" &&
        h.weeklyReport.squadId !== squadFilter
      ) {
        return false;
      }
      if (weekFilter !== "ALL" && h.weeklyReport.weekKey !== weekFilter) {
        return false;
      }
      return true;
    });
  }, [initialHighlights, isAdmin, squadFilter, weekFilter]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
          Executive Highlights &amp; Critical Concerns
        </h2>
        <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
          {filtered.length} flagged {filtered.length === 1 ? "item" : "items"} ·{" "}
          {scopeLabel}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
        {isAdmin && (
          <select
            aria-label="Filter highlights by team"
            value={squadFilter}
            onChange={(e) => setSquadFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700"
          >
            <option value="ALL">All Teams</option>
            {squads.map((sq) => (
              <option key={sq.id} value={sq.id}>
                {sq.code} — {sq.name}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Filter highlights by week"
          value={weekFilter}
          onChange={(e) => setWeekFilter(e.target.value)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700"
        >
          <option value="ALL">All Weeks</option>
          {availableWeeks.map((wk) => (
            <option key={wk} value={wk}>
              {wk}
            </option>
          ))}
        </select>

        {(squadFilter !== "ALL" || weekFilter !== "ALL") && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSquadFilter("ALL");
              setWeekFilter("ALL");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Flame className="h-5 w-5" aria-hidden="true" />}
          title="No highlighted items match your filters"
          description="Items flagged as Highlight / Critical inside weekly rollups appear here for executive visibility."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-amber-300 bg-white p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <HighlightBadge />
                    <span className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono text-xs font-semibold text-teal-900 tabular-nums">
                      {item.weeklyReport.weekKey}
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {item.weeklyReport.squad.code} ·{" "}
                      {item.weeklyReport.squad.unit.code}
                    </span>
                    {item.application && (
                      <Badge variant="neutral" size="sm" className="font-mono">
                        {item.application.code}
                      </Badge>
                    )}
                    {item.dailyActivity?.ticketRef && (
                      <Badge variant="neutral" size="sm" className="font-mono">
                        {item.dailyActivity.ticketRef}
                      </Badge>
                    )}
                    {item.dailyActivity?.isSelfApproved && (
                      <Badge variant="warning" size="sm">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        <span>Self-Approved</span>
                      </Badge>
                    )}
                    <WeeklyStatusBadge status={item.weeklyReport.status} />
                  </div>

                  <h3 className="text-base font-semibold text-slate-900">
                    {item.dailyActivity?.title ?? "Weekly Highlight Item"}
                  </h3>
                  <p className="text-xs text-amber-900">
                    Flagged by Team Lead in Weekly Report
                  </p>
                </div>

                <Link
                  href={`/weekly/${item.weeklyReportId}`}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:border-teal-600 hover:text-teal-800"
                >
                  <span>Open Weekly Report</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {item.highlightReason && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-950">
                  <span className="font-semibold">Escalation reason:</span>{" "}
                  {item.highlightReason}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <p className="font-semibold text-slate-700">
                    Status This Week
                  </p>
                  <p className="mt-1 text-slate-700 whitespace-pre-wrap">
                    {item.statusThisWeek || "—"}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <p className="font-semibold text-slate-700">Next Week Plan</p>
                  <p className="mt-1 text-slate-600 whitespace-pre-wrap">
                    {item.nextWeekPlan || "—"}
                  </p>
                </div>
              </div>

              {item.dailyActivity && (
                <p className="text-xs text-slate-500">
                  PICs:{" "}
                  <strong className="font-medium text-slate-700">
                    {item.dailyActivity.pics
                      .map((p) => p.user.displayName)
                      .join(", ")}
                  </strong>{" "}
                  · Progress:{" "}
                  <strong className="font-mono text-teal-800 tabular-nums">
                    {item.dailyActivity.progressPct}%
                  </strong>
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
