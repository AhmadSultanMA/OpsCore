"use client";

import { Loader2, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type {
  ActivityAppOption,
  ActivityMemberOption,
  ActivitySquadOption,
} from "./StatusBadge";

export interface ActivityFilterState {
  q: string;
  squadId: string;
  appId: string;
  picId: string;
  category: string;
  status: string;
  dateFrom: string;
  dateTo: string;
}

export interface ActivityFiltersProps {
  isAdmin: boolean;
  filters: ActivityFilterState;
  loading: boolean;
  squads: ActivitySquadOption[];
  apps: ActivityAppOption[];
  members: ActivityMemberOption[];
  onChange: (patch: Partial<ActivityFilterState>) => void;
  onReset: () => void;
}

export function ActivityFilters({
  isAdmin,
  filters,
  loading,
  squads,
  apps,
  members,
  onChange,
  onReset,
}: ActivityFiltersProps) {
  const hasActiveFilters =
    Boolean(filters.q) ||
    filters.squadId !== "ALL" ||
    filters.appId !== "ALL" ||
    filters.picId !== "ALL" ||
    filters.category !== "ALL" ||
    filters.status !== "ALL" ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo);

  const visibleApps =
    isAdmin && filters.squadId !== "ALL"
      ? apps.filter((a) => a.squadId === filters.squadId)
      : apps;

  const visibleMembers =
    isAdmin && filters.squadId !== "ALL"
      ? members.filter((m) => m.squadId === filters.squadId)
      : members;

  return (
    <div className="sticky top-14 z-10 rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs p-3 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filters.q}
            onChange={(e) => onChange({ q: e.target.value })}
            placeholder="Search title, keterangan, ticket ref (PIR/CRQ/INC), or app..."
            aria-label="Search squad activities"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
          />
          {loading && (
            <Loader2
              className="absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-teal-700"
              aria-hidden="true"
            />
          )}
        </div>

        {isAdmin && (
          <select
            aria-label="Filter by squad"
            value={filters.squadId}
            onChange={(e) =>
              onChange({
                squadId: e.target.value,
                appId: "ALL",
                picId: "ALL",
              })
            }
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-teal-700"
          >
            <option value="ALL">All Squads</option>
            {squads.map((sq) => (
              <option key={sq.id} value={sq.id}>
                {sq.code} — {sq.name}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Filter by application"
          value={filters.appId}
          onChange={(e) => onChange({ appId: e.target.value })}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-teal-700"
        >
          <option value="ALL">All Applications</option>
          <option value="GENERAL">Squad-wide / General</option>
          {visibleApps.map((app) => (
            <option key={app.id} value={app.id}>
              {app.code} — {app.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by PIC"
          value={filters.picId}
          onChange={(e) => onChange({ picId: e.target.value })}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800 focus:border-teal-700"
        >
          <option value="ALL">All PICs</option>
          {visibleMembers.map((m) => (
            <option key={m.id} value={m.id}>
              {m.displayName}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filter by category"
          value={filters.category}
          onChange={(e) => onChange({ category: e.target.value })}
          className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 focus:border-teal-700"
        >
          <option value="ALL">All Categories</option>
          <option value="PROJECT">Project</option>
          <option value="BAU">BAU</option>
          <option value="PROD_ISSUE">Prod Issue</option>
          <option value="CHANGE">Change</option>
          <option value="IMPROVEMENT">Improvement</option>
        </select>

        <select
          aria-label="Filter by status"
          value={filters.status}
          onChange={(e) => onChange({ status: e.target.value })}
          className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 focus:border-teal-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="APPROVED">Approved</option>
          <option value="REVISION_REQUESTED">Revision Requested</option>
        </select>

        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <span>From</span>
          <input
            type="date"
            aria-label="Date from"
            value={filters.dateFrom}
            onChange={(e) => onChange({ dateFrom: e.target.value })}
            className="h-8 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900 focus:border-teal-700"
          />
          <span>to</span>
          <input
            type="date"
            aria-label="Date to"
            value={filters.dateTo}
            onChange={(e) => onChange({ dateTo: e.target.value })}
            className="h-8 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900 focus:border-teal-700"
          />
        </div>

        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={onReset}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </Button>
        )}
      </div>
    </div>
  );
}
