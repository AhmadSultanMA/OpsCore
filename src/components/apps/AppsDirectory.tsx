"use client";

import { useEffect, useRef, useState } from "react";
import { AppWindow, Loader2, Plus, Search } from "lucide-react";
import type { Role } from "@prisma/client";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { AppCard, type AppListItem } from "./AppCard";
import { CreateAppModal, type SquadWithLeadOption } from "./CreateAppModal";

export interface AppsDirectoryProps {
  userRole: Role;
  currentUser: {
    id: string;
    username: string;
    displayName: string;
  };
  ownSquadLabel: string;
  initialApps: AppListItem[];
  squads: SquadWithLeadOption[];
  initialSquadFilter?: string;
  initialStatusFilter?: string;
}

export function AppsDirectory({
  userRole,
  currentUser,
  ownSquadLabel,
  initialApps,
  squads,
  initialSquadFilter = "ALL",
  initialStatusFilter = "ALL",
}: AppsDirectoryProps) {
  const { toast } = useToast();
  const [apps, setApps] = useState<AppListItem[]>(initialApps);
  const [query, setQuery] = useState("");
  const [squadFilter, setSquadFilter] = useState(
    userRole === "ADMIN" ? initialSquadFilter : "ALL"
  );
  const [criticalityFilter, setCriticalityFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [includeArchived, setIncludeArchived] = useState(
    initialStatusFilter === "ARCHIVED"
  );
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const isFirstRender = useRef(true);
  const isAdmin = userRole === "ADMIN";
  const canCreateApp =
    userRole === "ADMIN" || (userRole === "TEAM_LEAD" && squads.length > 0);
  const canToggleArchived = userRole === "ADMIN" || userRole === "TEAM_LEAD";

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (isAdmin && squadFilter !== "ALL") params.set("squadId", squadFilter);
        if (criticalityFilter !== "ALL") {
          params.set("criticality", criticalityFilter);
        }
        if (statusFilter !== "ALL") params.set("status", statusFilter);
        if (canToggleArchived && includeArchived) {
          params.set("includeArchived", "true");
        }

        const res = await fetch(`/api/apps?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        const mapped: AppListItem[] = (data.apps ?? []).map(
          (raw: {
            id: string;
            code: string;
            name: string;
            aliases?: string[];
            summary?: string | null;
            squadId: string;
            status: AppListItem["status"];
            criticality: AppListItem["criticality"];
            version: number;
            archivedAt?: string | null;
            blockCount?: number;
            dossierBlocks?: unknown;
            extraEditorsCount?: number;
            projectCount?: number;
            activeProjectCount?: number;
            matchedProjects?: AppListItem["matchedProjects"];
            squad: AppListItem["squad"];
            ownerTeamLead: AppListItem["ownerTeamLead"];
            sme1?: AppListItem["sme1"];
            sme2?: AppListItem["sme2"];
            editors?: unknown[];
            canEdit: boolean;
            canManageAccess: boolean;
          }) => ({
            id: raw.id,
            code: raw.code,
            name: raw.name,
            aliases: raw.aliases ?? [],
            summary: raw.summary ?? null,
            squadId: raw.squadId,
            status: raw.status,
            criticality: raw.criticality,
            version: raw.version,
            archivedAt: raw.archivedAt ?? null,
            blockCount:
              typeof raw.blockCount === "number"
                ? raw.blockCount
                : Array.isArray(raw.dossierBlocks)
                  ? raw.dossierBlocks.length
                  : 0,
            projectCount: typeof raw.projectCount === "number" ? raw.projectCount : 0,
            activeProjectCount:
              typeof raw.activeProjectCount === "number"
                ? raw.activeProjectCount
                : 0,
            matchedProjects: Array.isArray(raw.matchedProjects)
              ? raw.matchedProjects
              : [],
            squad: raw.squad,
            ownerTeamLead: raw.ownerTeamLead,
            sme1: raw.sme1 ?? null,
            sme2: raw.sme2 ?? null,
            extraEditorsCount:
              typeof raw.extraEditorsCount === "number"
                ? raw.extraEditorsCount
                : Array.isArray(raw.editors)
                  ? raw.editors.length
                  : 0,
            canEdit: raw.canEdit,
            canManageAccess: raw.canManageAccess,
          })
        );
        setApps(mapped);
      } catch (err) {
        if ((err as { name?: string }).name !== "AbortError") {
          toast({
            variant: "error",
            title: "Search failed",
            description: "Could not load applications. Please try again.",
          });
        }
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    query,
    squadFilter,
    criticalityFilter,
    statusFilter,
    includeArchived,
    isAdmin,
    canToggleArchived,
    toast,
  ]);

  function resetFilters() {
    setQuery("");
    setSquadFilter("ALL");
    setCriticalityFilter("ALL");
    setStatusFilter("ALL");
    setIncludeArchived(false);
  }

  function handleCreated(newApp: AppListItem) {
    setApps((prev) => [newApp, ...prev]);
    toast({
      variant: "success",
      title: "Application created",
      description: `${newApp.code} (${newApp.name}) assigned to ${newApp.squad.code} · TL ${newApp.ownerTeamLead.displayName}.`,
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
            Applications Directory
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
            {apps.length} {apps.length === 1 ? "application" : "applications"} ·{" "}
            {ownSquadLabel}
          </p>
        </div>

        {canCreateApp && (
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Application</span>
          </Button>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search app code, name, alias, project code, IP, notes, or link..."
            aria-label="Search applications and dossiers"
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
            aria-label="Filter by team"
            value={squadFilter}
            onChange={(e) => setSquadFilter(e.target.value)}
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
          aria-label="Filter by criticality"
          value={criticalityFilter}
          onChange={(e) => setCriticalityFilter(e.target.value)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700"
        >
          <option value="ALL">All Criticalities</option>
          <option value="CRITICAL">Critical</option>
          <option value="HIGH">High</option>
          <option value="MODERATE">Moderate</option>
          <option value="LOW">Low</option>
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="MAINTENANCE">Maintenance</option>
          <option value="PLANNED">Planned</option>
          <option value="DEPRECATED">Deprecated</option>
          {canToggleArchived && <option value="ARCHIVED">Archived</option>}
        </select>

        {canToggleArchived && (
          <label className="inline-flex items-center gap-2 px-1 text-xs font-medium text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-teal-700"
            />
            <span>Include archived</span>
          </label>
        )}

        {(query ||
          squadFilter !== "ALL" ||
          criticalityFilter !== "ALL" ||
          statusFilter !== "ALL" ||
          includeArchived) && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Clear filters
            </Button>
          )}
      </div>

      {/* Results */}
      {apps.length === 0 ? (
        <EmptyState
          icon={<AppWindow className="h-5 w-5" aria-hidden="true" />}
          title="No applications match your filters"
          description={
            query || squadFilter !== "ALL" || criticalityFilter !== "ALL" || statusFilter !== "ALL"
              ? "Try broadening your search keyword or clearing active filters."
              : canCreateApp
                ? isAdmin
                  ? "Create your first application and assign it to a team."
                  : "Create your first application for your team."
                : "No applications have been assigned to your team yet."
          }
          action={
            query ||
              squadFilter !== "ALL" ||
              criticalityFilter !== "ALL" ||
              statusFilter !== "ALL" ||
              includeArchived ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Reset filters
              </Button>
            ) : canCreateApp ? (
              <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>New Application</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {apps.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </div>
      )}

      {canCreateApp && (
        <CreateAppModal
          open={createOpen}
          userRole={userRole}
          currentUser={currentUser}
          squads={squads}
          onClose={() => setCreateOpen(false)}
          onCreated={handleCreated}
        />
      )}
    </div>
  );
}
