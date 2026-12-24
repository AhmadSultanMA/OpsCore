"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Eye,
  Layers,
  Pencil,
  RefreshCw,
  Save,
  Shield,
  X,
} from "lucide-react";
import type { AppStatus, Criticality, Role } from "@prisma/client";
import type { DossierBlock } from "@/lib/validation";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { SecretWarningBanner } from "@/components/ui/SecretWarningBanner";
import { useToast } from "@/components/ui/Toast";
import { BlockRenderer } from "./BlockRenderer";
import type { SquadMemberOption } from "./AccessDrawer";
import type { AppProjectRecord } from "./AppProjectsTab";
import type { AppScopedActivityItem } from "./AppActivitiesTab";

const DossierBlockEditor = dynamic(
  () => import("./DossierBlockEditor").then((m) => m.DossierBlockEditor),
  {
    loading: () => (
      <div className="h-40 animate-pulse rounded-xl border border-slate-200 bg-white" />
    ),
  }
);

const AccessDrawer = dynamic(() =>
  import("./AccessDrawer").then((m) => m.AccessDrawer)
);

const AppProjectsTab = dynamic(
  () => import("./AppProjectsTab").then((m) => m.AppProjectsTab),
  {
    loading: () => (
      <div className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white" />
    ),
  }
);

const AppActivitiesTab = dynamic(
  () => import("./AppActivitiesTab").then((m) => m.AppActivitiesTab),
  {
    loading: () => (
      <div className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white" />
    ),
  }
);

export type AppDetailTab = "dossier" | "projects" | "activities";

export interface AppDossierData {
  id: string;
  code: string;
  name: string;
  aliases: string[];
  summary: string | null;
  squadId: string;
  status: AppStatus;
  criticality: Criticality;
  dossierBlocks: DossierBlock[];
  version: number;
  archivedAt: string | null;
  updatedAt: string;
  squad: {
    id: string;
    code: string;
    name: string;
    unit: {
      id: string;
      code: string;
      name: string;
    };
  };
  ownerTeamLead: {
    id: string;
    username: string;
    displayName: string;
    role: Role;
  };
  sme1: SquadMemberOption | null;
  sme2: SquadMemberOption | null;
  editors: Array<{
    id: string;
    userId: string;
    user: SquadMemberOption;
  }>;
  updatedBy: {
    id: string;
    username: string;
    displayName: string;
  };
  canEdit: boolean;
  canManageAccess: boolean;
}

const CRITICALITY_BADGE: Record<
  Criticality,
  { label: string; variant: BadgeVariant }
> = {
  CRITICAL: { label: "Critical", variant: "danger" },
  HIGH: { label: "High", variant: "warning" },
  MODERATE: { label: "Moderate", variant: "info" },
  LOW: { label: "Low", variant: "neutral" },
};

const STATUS_BADGE: Record<AppStatus, { label: string; variant: BadgeVariant }> =
  {
    ACTIVE: { label: "Active", variant: "success" },
    MAINTENANCE: { label: "Maintenance", variant: "warning" },
    PLANNED: { label: "Planned", variant: "info" },
    DEPRECATED: { label: "Deprecated", variant: "neutral" },
    ARCHIVED: { label: "Archived", variant: "danger" },
  };

const BLOCK_TYPE_ORDER: DossierBlock["type"][] = [
  "MARKDOWN",
  "KEY_VALUE",
  "LINK_CARD",
  "CONTACT",
  "MILESTONE",
  "INCIDENT_NOTE",
];

const BLOCK_TYPE_LABELS: Record<DossierBlock["type"], string> = {
  MARKDOWN: "Markdown",
  KEY_VALUE: "Key / Value",
  LINK_CARD: "Link Card",
  CONTACT: "Contacts",
  MILESTONE: "Milestones",
  INCIDENT_NOTE: "Incident Note",
};

function formatWibTimestamp(iso: string): string {
  try {
    return (
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jakarta",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(iso)) + " WIB"
    );
  } catch {
    return iso;
  }
}

export interface AppDossierClientProps {
  initialApp: AppDossierData;
  squadMembers: SquadMemberOption[];
  initialProjects?: AppProjectRecord[];
  initialActivities?: AppScopedActivityItem[];
  initialTab?: AppDetailTab;
  initialProjectId?: string | null;
}

export function AppDossierClient({
  initialApp,
  squadMembers,
  initialProjects = [],
  initialActivities = [],
  initialTab = "dossier",
  initialProjectId = null,
}: AppDossierClientProps) {
  const { toast } = useToast();
  const [app, setApp] = useState<AppDossierData>(initialApp);
  const [projects, setProjects] = useState<AppProjectRecord[]>(initialProjects);
  const [activeTab, setActiveTab] = useState<AppDetailTab>(initialTab);
  const [editing, setEditing] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  function switchTab(next: AppDetailTab) {
    setActiveTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", next);
      if (next !== "projects") {
        url.searchParams.delete("project");
      }
      window.history.replaceState(null, "", url.pathname + url.search);
    }
  }

  // Draft fields for edit mode
  const [draftName, setDraftName] = useState(app.name);
  const [draftAliases, setDraftAliases] = useState(app.aliases.join(", "));
  const [draftSummary, setDraftSummary] = useState(app.summary ?? "");
  const [draftStatus, setDraftStatus] = useState<AppStatus>(app.status);
  const [draftCriticality, setDraftCriticality] = useState<Criticality>(
    app.criticality
  );
  const [draftBlocks, setDraftBlocks] = useState<DossierBlock[]>(
    app.dossierBlocks
  );

  const [saving, setSaving] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflictVersion, setConflictVersion] = useState<number | null>(null);
  const [blockTypeFilter, setBlockTypeFilter] = useState<
    "ALL" | DossierBlock["type"]
  >("ALL");

  const blockTypeCounts = useMemo(() => {
    const counts: Partial<Record<DossierBlock["type"], number>> = {};
    for (const block of app.dossierBlocks) {
      counts[block.type] = (counts[block.type] ?? 0) + 1;
    }
    return counts;
  }, [app.dossierBlocks]);

  const activeBlockTypes = useMemo(
    () => BLOCK_TYPE_ORDER.filter((type) => (blockTypeCounts[type] ?? 0) > 0),
    [blockTypeCounts]
  );

  const effectiveBlockFilter =
    blockTypeFilter !== "ALL" && (blockTypeCounts[blockTypeFilter] ?? 0) === 0
      ? "ALL"
      : blockTypeFilter;

  const visibleBlocks = useMemo(() => {
    if (effectiveBlockFilter === "ALL") return app.dossierBlocks;
    return app.dossierBlocks.filter((b) => b.type === effectiveBlockFilter);
  }, [app.dossierBlocks, effectiveBlockFilter]);

  function enterEditMode() {
    switchTab("dossier");
    setDraftName(app.name);
    setDraftAliases(app.aliases.join(", "));
    setDraftSummary(app.summary ?? "");
    setDraftStatus(app.status);
    setDraftCriticality(app.criticality);
    setDraftBlocks(app.dossierBlocks);
    setError(null);
    setConflictVersion(null);
    setEditing(true);
  }

  function cancelEditMode() {
    setEditing(false);
    setError(null);
    setConflictVersion(null);
  }

  async function handleReloadLatest() {
    setReloading(true);
    setError(null);
    try {
      const res = await fetch(`/api/apps/${app.id}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to reload latest dossier.");
        return;
      }
      const fresh: AppDossierData = {
        ...data.app,
        dossierBlocks: Array.isArray(data.app.dossierBlocks)
          ? data.app.dossierBlocks
          : [],
      };
      setApp(fresh);
      setDraftName(fresh.name);
      setDraftAliases(fresh.aliases.join(", "));
      setDraftSummary(fresh.summary ?? "");
      setDraftStatus(fresh.status);
      setDraftCriticality(fresh.criticality);
      setDraftBlocks(fresh.dossierBlocks);
      setConflictVersion(null);
      toast({
        variant: "info",
        title: "Reloaded latest version",
        description: `Loaded v${fresh.version} updated by ${fresh.updatedBy.displayName}.`,
      });
    } catch {
      setError("Could not reach the server to reload.");
    } finally {
      setReloading(false);
    }
  }

  async function handleSave() {
    setError(null);
    setConflictVersion(null);

    if (!draftName.trim()) {
      setError("Application name is required.");
      return;
    }

    const aliases = draftAliases
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Record<string, unknown> = {
      version: app.version,
      name: draftName.trim(),
      aliases,
      summary: draftSummary.trim() || null,
      dossierBlocks: draftBlocks.map((b, i) => ({ ...b, order: i })),
    };

    if (app.canManageAccess) {
      payload.status = draftStatus;
      payload.criticality = draftCriticality;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/apps/${app.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 409) {
        setConflictVersion(
          typeof data.currentVersion === "number"
            ? data.currentVersion
            : app.version + 1
        );
        return;
      }

      if (!res.ok) {
        setError(data.error ?? "Failed to save dossier changes.");
        return;
      }

      const saved: AppDossierData = {
        ...data.app,
        dossierBlocks: Array.isArray(data.app.dossierBlocks)
          ? data.app.dossierBlocks
          : [],
      };
      setApp(saved);
      if (
        blockTypeFilter !== "ALL" &&
        !saved.dossierBlocks.some((b) => b.type === blockTypeFilter)
      ) {
        setBlockTypeFilter("ALL");
      }
      setEditing(false);
      toast({
        variant: "success",
        title: "Dossier saved",
        description: `${saved.code} updated to v${saved.version}.`,
      });
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const crit = CRITICALITY_BADGE[app.criticality];
  const stat = STATUS_BADGE[app.status];
  const isArchived = app.status === "ARCHIVED" || Boolean(app.archivedAt);

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/apps"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Applications</span>
        </Link>
      </div>

      {/* Structured Header */}
      <header className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-teal-900">
                {app.code}
              </span>
              <Badge variant={crit.variant} size="md">
                {crit.label}
              </Badge>
              <Badge variant={stat.variant} size="md">
                {stat.label}
              </Badge>
              <Badge variant={app.canEdit ? "primary" : "neutral"} size="md">
                {app.canEdit ? (
                  <>
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    <span>Can Edit</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3 w-3" aria-hidden="true" />
                    <span>Read-Only</span>
                  </>
                )}
              </Badge>
            </div>

            <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
              {app.name}
            </h2>

            {app.aliases.length > 0 && (
              <p className="text-xs text-slate-500">
                Aliases: {app.aliases.join(", ")}
              </p>
            )}

            <p className="max-w-[75ch] text-sm text-slate-600 leading-relaxed">
              {app.summary || "No operational summary documented yet."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {app.canManageAccess && !editing && (
              <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
                <Shield className="h-4 w-4" aria-hidden="true" />
                <span>Manage Access</span>
              </Button>
            )}

            {app.canEdit && !editing && (
              <Button variant="primary" onClick={enterEditMode}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                <span>Edit Dossier</span>
              </Button>
            )}

            {editing && (
              <>
                <Button
                  variant="secondary"
                  onClick={cancelEditMode}
                  disabled={saving}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>Cancel</span>
                </Button>
                <Button variant="primary" loading={saving} onClick={handleSave}>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>Save Changes</span>
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Metadata Strip */}
        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-xs sm:grid-cols-3 lg:grid-cols-5">
          <div>
            <dt className="text-slate-500">Team</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              <span className="font-mono">{app.squad.code}</span> ·{" "}
              {app.squad.unit.code}
            </dd>
          </div>

          <div>
            <dt className="text-slate-500">TL Owner</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {app.ownerTeamLead.displayName}
            </dd>
          </div>

          <div>
            <dt className="text-slate-500">SME 1</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {app.sme1 ? app.sme1.displayName : "Unassigned"}
            </dd>
          </div>

          <div>
            <dt className="text-slate-500">SME 2</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {app.sme2 ? app.sme2.displayName : "Unassigned"}
            </dd>
          </div>

          <div>
            <dt className="text-slate-500">Extra Editors</dt>
            <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
              {app.editors.length}{" "}
              {app.editors.length === 1 ? "member" : "members"}
            </dd>
          </div>
        </dl>

        <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500 tabular-nums">
          <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span>
            Last updated by{" "}
            <strong className="font-medium text-slate-700">
              {app.updatedBy.displayName}
            </strong>{" "}
            at {formatWibTimestamp(app.updatedAt)}
          </span>
        </div>
      </header>

      {/* 3-Tab Navigation Bar */}
      {!editing && (
        <div
          role="tablist"
          aria-label="Application detail sections"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1"
        >
          {(
            [
              { key: "dossier", label: "Overview & Dossier" },
              {
                key: "projects",
                label: `Projects (${projects.filter((p) => !p.archivedAt).length})`,
              },
              {
                key: "activities",
                label: `Activities (${initialActivities.length})`,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchTab(tab.key)}
                className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer tabular-nums ${
                  active
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Edit Mode Banners & Form */}
      {editing && (
        <div className="space-y-4">
          <SecretWarningBanner />

          {conflictVersion !== null && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">
                    Version conflict (latest is v{conflictVersion})
                  </p>
                  <p className="text-xs text-rose-800">
                    Another editor saved changes while you were editing. Reload
                    the latest version before saving so their updates are not
                    overwritten.
                  </p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                loading={reloading}
                onClick={handleReloadLatest}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reload Latest Version</span>
              </Button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          {/* Header metadata edit fields */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Application Header Details
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Application Name
                </label>
                <input
                  type="text"
                  disabled={saving}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="mt-1 block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Aliases (comma-separated)
                </label>
                <input
                  type="text"
                  disabled={saving}
                  value={draftAliases}
                  onChange={(e) => setDraftAliases(e.target.value)}
                  className="mt-1 block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700"
                />
              </div>
            </div>

            {app.canManageAccess && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Criticality
                  </label>
                  <select
                    disabled={saving}
                    value={draftCriticality}
                    onChange={(e) =>
                      setDraftCriticality(e.target.value as Criticality)
                    }
                    className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700"
                  >
                    <option value="CRITICAL">Critical</option>
                    <option value="HIGH">High</option>
                    <option value="MODERATE">Moderate</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Status
                  </label>
                  <select
                    disabled={saving}
                    value={draftStatus}
                    onChange={(e) =>
                      setDraftStatus(e.target.value as AppStatus)
                    }
                    className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="MAINTENANCE">Maintenance</option>
                    <option value="PLANNED">Planned</option>
                    <option value="DEPRECATED">Deprecated</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Operational Summary
              </label>
              <textarea
                rows={2}
                disabled={saving}
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700"
              />
            </div>
          </div>

          {/* Dynamic Blocks Editor */}
          <DossierBlockEditor
            blocks={draftBlocks}
            onChange={setDraftBlocks}
            disabled={saving}
          />
        </div>
      )}

      {/* Read-Only Blocks View (Overview & Dossier tab) */}
      {!editing && activeTab === "dossier" && (
        <div className="space-y-4">
          {app.dossierBlocks.length === 0 ? (
            <EmptyState
              icon={<Layers className="h-5 w-5" aria-hidden="true" />}
              title="No dossier blocks yet"
              description={
                app.canEdit
                  ? "Start documenting this application with operational notes, non-secret endpoints, external link cards, contacts, or incident references."
                  : "No dossier blocks have been added for this application yet."
              }
              action={
                app.canEdit ? (
                  <Button variant="primary" size="sm" onClick={enterEditMode}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit Dossier</span>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div
                role="tablist"
                aria-label="Filter dossier blocks by type"
                className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveBlockFilter === "ALL"}
                  onClick={() => setBlockTypeFilter("ALL")}
                  className={`inline-flex h-8 items-center rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                    effectiveBlockFilter === "ALL"
                      ? "border-teal-700 bg-teal-700 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-teal-500 hover:text-teal-900"
                  }`}
                >
                  All ({app.dossierBlocks.length})
                </button>
                {activeBlockTypes.map((type) => {
                  const count = blockTypeCounts[type] ?? 0;
                  const isActive = effectiveBlockFilter === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setBlockTypeFilter(type)}
                      className={`inline-flex h-8 items-center rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                        isActive
                          ? "border-teal-700 bg-teal-700 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-teal-500 hover:text-teal-900"
                      }`}
                    >
                      {BLOCK_TYPE_LABELS[type]} ({count})
                    </button>
                  );
                })}
              </div>

              {visibleBlocks.map((block) => (
                <BlockRenderer key={block.id} block={block} />
              ))}
            </>
          )}
        </div>
      )}

      {/* Projects Tab */}
      {!editing && activeTab === "projects" && (
        <AppProjectsTab
          appId={app.id}
          appCode={app.code}
          canEdit={app.canEdit}
          canManageAccess={app.canManageAccess}
          projects={projects}
          squadMembers={squadMembers}
          initialOpenProjectId={initialProjectId}
          onProjectsChange={setProjects}
        />
      )}

      {/* Activities Tab */}
      {!editing && activeTab === "activities" && (
        <AppActivitiesTab
          appCode={app.code}
          activities={initialActivities}
          projects={projects}
        />
      )}

      {app.canManageAccess && drawerOpen && (
        <AccessDrawer
          open={drawerOpen}
          appId={app.id}
          appCode={app.code}
          appVersion={app.version}
          isArchived={isArchived}
          ownerTeamLead={app.ownerTeamLead}
          currentSme1Id={app.sme1?.id ?? null}
          currentSme2Id={app.sme2?.id ?? null}
          currentEditorUserIds={app.editors.map((e) => e.userId)}
          squadMembers={squadMembers}
          onClose={() => setDrawerOpen(false)}
          onUpdated={({ version, sme1, sme2, editors }) => {
            setApp((prev) => ({
              ...prev,
              version,
              sme1,
              sme2,
              editors,
            }));
            toast({
              variant: "success",
              title: "Access updated",
              description: `SME and delegated editor permissions saved for ${app.code}.`,
            });
          }}
          onArchived={() => {
            setApp((prev) => ({
              ...prev,
              status: "ARCHIVED",
              archivedAt: new Date().toISOString(),
              version: prev.version + 1,
            }));
            toast({
              variant: "info",
              title: "Application archived",
              description: `${app.code} has been soft-archived. Historical activity logs remain intact.`,
            });
          }}
        />
      )}
    </div>
  );
}
