"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, ChevronRight, FileBarChart2 } from "lucide-react";
import type { Role, WeeklyReportStatus } from "@prisma/client";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import {
  HighlightBadge,
  WeeklyStatusBadge,
  WeeklyUpdatedBadge,
} from "./HighlightBadge";

export interface WeeklyReportSummary {
  id: string;
  squadId: string;
  weekKey: string;
  periodLabel: string;
  status: WeeklyReportStatus;
  executiveSummary: string | null;
  submissionCount: number;
  updateNote: string | null;
  itemCount: number;
  highlightCount: number;
  newItemsCount: number;
  updatedAt: string;
  squad: {
    id: string;
    code: string;
    name: string;
  };
  submittedBy: { displayName: string } | null;
  reviewedBy: { displayName: string } | null;
}

export interface WeeklyListClientProps {
  userRole: Role;
  scopeLabel: string;
  currentWibWeekKey: string;
  initialReports: WeeklyReportSummary[];
  squads: Array<{ id: string; code: string; name: string }>;
  initialSquadFilter?: string;
  initialStatusFilter?: string;
}

export function WeeklyListClient({
  userRole,
  scopeLabel,
  currentWibWeekKey,
  initialReports,
  squads,
  initialSquadFilter = "ALL",
  initialStatusFilter = "ALL",
}: WeeklyListClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const isAdmin = userRole === "ADMIN";
  const isTeamLead = userRole === "TEAM_LEAD";
  const isOfficer = userRole === "OFFICER";

  const [weekKeyInput, setWeekKeyInput] = useState(currentWibWeekKey);
  const [openingWeek, setOpeningWeek] = useState(false);
  const [squadFilter, setSquadFilter] = useState(
    isAdmin ? initialSquadFilter : "ALL"
  );
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [updatedOnly, setUpdatedOnly] = useState(false);

  const updatedCount = useMemo(
    () => initialReports.filter((r) => r.submissionCount > 1).length,
    [initialReports]
  );

  const filteredReports = useMemo(() => {
    return initialReports.filter((r) => {
      if (isAdmin && squadFilter !== "ALL" && r.squadId !== squadFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && r.status !== statusFilter) {
        return false;
      }
      if (updatedOnly && r.submissionCount <= 1) {
        return false;
      }
      return true;
    });
  }, [initialReports, isAdmin, squadFilter, statusFilter, updatedOnly]);

  async function handleGenerateOrOpenWeek() {
    if (!/^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/.test(weekKeyInput.trim())) {
      toast({
        variant: "error",
        title: "Invalid ISO week",
        description: "Enter a valid week in YYYY-Www format (e.g. 2026-W52).",
      });
      return;
    }

    setOpeningWeek(true);
    try {
      const res = await fetch("/api/weekly-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekKey: weekKeyInput.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Could not open week",
          description: data.error ?? "Please check the selected week.",
        });
        return;
      }

      router.push(`/weekly/${data.report.id}`);
      router.refresh();
    } catch {
      toast({
        variant: "error",
        title: "Network error",
        description: "Could not reach the server.",
      });
    } finally {
      setOpeningWeek(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
            Weekly Reports
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
            {filteredReports.length}{" "}
            {filteredReports.length === 1 ? "report" : "reports"} · {scopeLabel}
          </p>
        </div>

        {isTeamLead && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2">
            <label
              htmlFor="week-picker"
              className="pl-1.5 text-xs font-medium text-slate-700"
            >
              Week (WIB):
            </label>
            <input
              id="week-picker"
              type="week"
              value={weekKeyInput}
              onChange={(e) => setWeekKeyInput(e.target.value)}
              suppressHydrationWarning
              className="h-8 rounded-lg border border-slate-300 px-2.5 font-mono text-xs text-slate-900 focus:border-teal-700"
            />
            <Button
              variant="primary"
              size="sm"
              loading={openingWeek}
              onClick={handleGenerateOrOpenWeek}
            >
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Generate / Open Week</span>
            </Button>
          </div>
        )}
      </div>

      {isOfficer && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
          Read-only view of your team&apos;s weekly rollups. Once your daily
          activities are approved by your TL, they sync automatically into the
          matching weekly report.
        </div>
      )}

      {/* Filter strip */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
        {isAdmin && (
          <select
            aria-label="Filter by team"
            value={squadFilter}
            onChange={(e) => setSquadFilter(e.target.value)}
            suppressHydrationWarning
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700"
          >
            <option value="ALL">All Teams</option>
            {squads.map((sq) => (
              <option key={sq.id} value={sq.id}>
                {sq.code} - {sq.name}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          suppressHydrationWarning
          className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="SUBMITTED">Submitted for Review</option>
          <option value="APPROVED">Approved</option>
          <option value="REVISION_REQUESTED">Revision Requested</option>
        </select>

        <button
          type="button"
          onClick={() => setUpdatedOnly((prev) => !prev)}
          suppressHydrationWarning
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${updatedOnly
              ? "border-sky-700 bg-sky-700 text-white"
              : "border-slate-300 bg-white text-slate-700 hover:border-sky-600 hover:text-sky-900"
            }`}
        >
          <span>Updated / Resubmitted ({updatedCount})</span>
        </button>

        {(squadFilter !== "ALL" || statusFilter !== "ALL" || updatedOnly) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSquadFilter("ALL");
              setStatusFilter("ALL");
              setUpdatedOnly(false);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {filteredReports.length === 0 ? (
        <EmptyState
          icon={<FileBarChart2 className="h-5 w-5" aria-hidden="true" />}
          title="No weekly reports yet"
          description={
            isTeamLead
              ? "Select an ISO week above and click Generate / Open Week to sync approved daily logs."
              : "No weekly reports match the selected filters."
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredReports.map((rep) => (
            <Link
              key={rep.id}
              href={`/weekly/${rep.id}`}
              className="group flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-teal-500 sm:flex-row sm:items-center"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono text-xs font-semibold text-teal-900 tabular-nums">
                    {rep.weekKey}
                  </span>
                  <span className="font-mono text-xs font-semibold text-slate-700">
                    {rep.squad.code}
                  </span>
                  <WeeklyStatusBadge status={rep.status} />
                  <WeeklyUpdatedBadge
                    submissionCount={rep.submissionCount}
                    newItemsCount={rep.newItemsCount}
                    status={rep.status}
                  />
                  {rep.highlightCount > 0 && <HighlightBadge />}
                </div>

                <h3 className="text-base font-semibold text-slate-900 group-hover:text-teal-800 transition-colors">
                  {rep.periodLabel} - {rep.squad.name}
                </h3>

                {rep.submissionCount > 1 && rep.updateNote && (
                  <p className="line-clamp-1 max-w-[80ch] text-xs font-medium text-sky-900">
                    Update note (v{rep.submissionCount}): {rep.updateNote}
                  </p>
                )}

                {rep.executiveSummary && (
                  <p className="line-clamp-2 max-w-[80ch] text-sm text-slate-600">
                    {rep.executiveSummary}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-4 shrink-0 text-xs text-slate-600 tabular-nums">
                <div className="text-right">
                  <p className="font-semibold text-slate-800">
                    {rep.itemCount} {rep.itemCount === 1 ? "item" : "items"}
                  </p>
                  <p className="text-slate-500">
                    {rep.highlightCount} highlighted
                  </p>
                </div>
                <ChevronRight
                  className="h-4 w-4 text-slate-400 group-hover:text-teal-700"
                  aria-hidden="true"
                />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
