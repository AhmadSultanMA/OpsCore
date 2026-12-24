"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Archive,
  Calendar,
  ExternalLink,
  FolderKanban,
  Link2,
  Plus,
  Save,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import type { AppProjectStatus, LinkCategory, Role } from "@prisma/client";
import type { ProjectLink } from "@/lib/validation";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import type { SquadMemberOption } from "./AccessDrawer";

export interface AppProjectRecord {
  id: string;
  applicationId: string;
  squadId: string;
  code: string;
  name: string;
  description: string | null;
  status: AppProjectStatus;
  startDate: string | null;
  targetDate: string | null;
  liveDate: string | null;
  leadUserId: string | null;
  leadUser: {
    id: string;
    username: string;
    displayName: string;
    role: Role;
  } | null;
  notes: string | null;
  links: ProjectLink[];
  archivedAt: string | null;
  activityCount: number;
  updatedAt: string;
}

const PROJECT_STATUS_META: Record<
  AppProjectStatus,
  { label: string; variant: BadgeVariant }
> = {
  PLANNED: { label: "Planned", variant: "neutral" },
  IN_PROGRESS: { label: "In Progress", variant: "info" },
  SIT_UAT: { label: "SIT / UAT", variant: "warning" },
  LIVE: { label: "Live", variant: "success" },
  ON_HOLD: { label: "On Hold", variant: "warning" },
  CANCELLED: { label: "Cancelled", variant: "danger" },
};

const ACTIVE_STATUSES: readonly AppProjectStatus[] = [
  "PLANNED",
  "IN_PROGRESS",
  "SIT_UAT",
  "ON_HOLD",
];

const LINK_CATEGORIES: readonly LinkCategory[] = [
  "ARCHITECTURE",
  "SHAREPOINT",
  "RUNBOOK",
  "MONITORING",
  "TICKET",
  "REPOSITORY",
  "OTHER",
];

function createLinkId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function toDateInput(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}

function normalizeProject(raw: Record<string, unknown>): AppProjectRecord {
  const p = raw as unknown as AppProjectRecord;
  return {
    ...p,
    startDate: p.startDate ? String(p.startDate).slice(0, 10) : null,
    targetDate: p.targetDate ? String(p.targetDate).slice(0, 10) : null,
    liveDate: p.liveDate ? String(p.liveDate).slice(0, 10) : null,
    archivedAt: p.archivedAt ? String(p.archivedAt) : null,
    updatedAt: p.updatedAt ? String(p.updatedAt) : new Date().toISOString(),
    links: Array.isArray(p.links) ? p.links : [],
    activityCount:
      typeof p.activityCount === "number"
        ? p.activityCount
        : typeof (raw._count as { activities?: number } | undefined)?.activities ===
            "number"
          ? (raw._count as { activities: number }).activities
          : 0,
  };
}

export interface AppProjectsTabProps {
  appId: string;
  appCode: string;
  canEdit: boolean;
  canManageAccess: boolean;
  projects: AppProjectRecord[];
  squadMembers: SquadMemberOption[];
  initialOpenProjectId?: string | null;
  onProjectsChange: (next: AppProjectRecord[]) => void;
}

export function AppProjectsTab({
  appId,
  appCode,
  canEdit,
  canManageAccess,
  projects,
  squadMembers,
  initialOpenProjectId = null,
  onProjectsChange,
}: AppProjectsTabProps) {
  const { toast } = useToast();
  const [statusBucket, setStatusBucket] = useState<"ALL" | "ACTIVE" | "DONE">(
    "ALL"
  );
  const [showArchived, setShowArchived] = useState(false);

  // Slide-over drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("edit");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null
  );

  // Form fields
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [status, setStatus] = useState<AppProjectStatus>("PLANNED");
  const [leadUserId, setLeadUserId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [liveDate, setLiveDate] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [links, setLinks] = useState<ProjectLink[]>([]);
  const [saving, setSaving] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  function openCreateDrawer() {
    setDrawerMode("create");
    setSelectedProjectId(null);
    setCode(`PRJ-${appCode.slice(0, 6)}-`);
    setName("");
    setStatus("PLANNED");
    setLeadUserId("");
    setStartDate("");
    setTargetDate("");
    setLiveDate("");
    setDescription("");
    setNotes("");
    setLinks([]);
    setError(null);
    setDrawerOpen(true);
  }

  function openProjectDrawer(proj: AppProjectRecord) {
    setDrawerMode("edit");
    setSelectedProjectId(proj.id);
    setCode(proj.code);
    setName(proj.name);
    setStatus(proj.status);
    setLeadUserId(proj.leadUserId ?? "");
    setStartDate(toDateInput(proj.startDate));
    setTargetDate(toDateInput(proj.targetDate));
    setLiveDate(toDateInput(proj.liveDate));
    setDescription(proj.description ?? "");
    setNotes(proj.notes ?? "");
    setLinks(proj.links ?? []);
    setError(null);
    setDrawerOpen(true);
  }

  // Auto-open drawer when deep-linked via ?tab=projects&project=[projectId]
  useEffect(() => {
    if (!initialOpenProjectId) return;
    const target = projects.find((p) => p.id === initialOpenProjectId);
    if (target) {
      if (target.archivedAt) setShowArchived(true);
      openProjectDrawer(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOpenProjectId]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving && !archiving) {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, saving, archiving]);

  const visibleProjects = useMemo(() => {
    return projects.filter((p) => {
      if (!showArchived && p.archivedAt) return false;
      if (statusBucket === "ACTIVE") {
        return !p.archivedAt && ACTIVE_STATUSES.includes(p.status);
      }
      if (statusBucket === "DONE") {
        return p.status === "LIVE" || p.status === "CANCELLED";
      }
      return true;
    });
  }, [projects, showArchived, statusBucket]);

  const nonArchivedCount = useMemo(
    () => projects.filter((p) => !p.archivedAt).length,
    [projects]
  );
  const activeCount = useMemo(
    () =>
      projects.filter((p) => !p.archivedAt && ACTIVE_STATUSES.includes(p.status))
        .length,
    [projects]
  );
  const doneCount = useMemo(
    () =>
      projects.filter(
        (p) => !p.archivedAt && (p.status === "LIVE" || p.status === "CANCELLED")
      ).length,
    [projects]
  );
  const archivedCount = projects.length - nonArchivedCount;

  const isDrawerReadOnly =
    !canEdit ||
    (drawerMode === "edit" && Boolean(selectedProject?.archivedAt) && !canManageAccess);

  function addLinkRow() {
    setLinks((prev) => [
      ...prev,
      {
        id: createLinkId(),
        title: "",
        url: "https://",
        description: "",
        category: "RUNBOOK",
      },
    ]);
  }

  function updateLinkRow(idx: number, patch: Partial<ProjectLink>) {
    setLinks((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  }

  function removeLinkRow(idx: number) {
    setLinks((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isDrawerReadOnly) return;
    setError(null);

    const trimmedCode = code.trim().toUpperCase();
    if (!trimmedCode || !name.trim()) {
      setError("Project code and name are required.");
      return;
    }

    const cleanedLinks = links
      .filter((l) => l.title.trim() || (l.url.trim() && l.url.trim() !== "https://"))
      .map((l) => ({
        id: l.id || createLinkId(),
        title: l.title.trim(),
        url: l.url.trim(),
        description: l.description?.trim() || null,
        category: l.category,
      }));

    const payload = {
      code: trimmedCode,
      name: name.trim(),
      status,
      leadUserId: leadUserId || null,
      startDate: startDate || null,
      targetDate: targetDate || null,
      liveDate: liveDate || null,
      description: description.trim() || null,
      notes: notes.trim() || null,
      links: cleanedLinks,
    };

    setSaving(true);
    try {
      const url =
        drawerMode === "create"
          ? `/api/apps/${appId}/projects`
          : `/api/apps/${appId}/projects/${selectedProjectId}`;
      const res = await fetch(url, {
        method: drawerMode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to save project.");
        return;
      }

      const saved = normalizeProject(data.project);
      if (drawerMode === "create") {
        onProjectsChange([saved, ...projects]);
        toast({
          variant: "success",
          title: "Project created",
          description: `${saved.code} — ${saved.name}`,
        });
      } else {
        onProjectsChange(
          projects.map((p) => (p.id === saved.id ? saved : p))
        );
        toast({
          variant: "success",
          title: "Project updated",
          description: `${saved.code} saved.`,
        });
      }
      setDrawerOpen(false);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive() {
    if (!selectedProject || !canManageAccess) return;
    setArchiving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/apps/${appId}/projects/${selectedProject.id}/archive`,
        { method: "POST" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to archive project.");
        return;
      }
      const archived = normalizeProject(data.project);
      onProjectsChange(
        projects.map((p) => (p.id === archived.id ? archived : p))
      );
      toast({
        variant: "info",
        title: "Project archived",
        description: `${archived.code} archived. Linked activity logs remain intact.`,
      });
      setDrawerOpen(false);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setArchiving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "ALL", label: `All (${nonArchivedCount})` },
              { key: "ACTIVE", label: `Active (${activeCount})` },
              { key: "DONE", label: `Live & Done (${doneCount})` },
            ] as const
          ).map((chip) => {
            const active = statusBucket === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setStatusBucket(chip.key)}
                className={`inline-flex h-8 items-center rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                  active
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-teal-500 hover:text-teal-900"
                }`}
              >
                {chip.label}
              </button>
            );
          })}

          {canManageAccess && archivedCount > 0 && (
            <label className="ml-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 accent-teal-700"
              />
              <span>Show archived ({archivedCount})</span>
            </label>
          )}
        </div>

        {canEdit && (
          <Button variant="primary" size="sm" onClick={openCreateDrawer}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Project</span>
          </Button>
        )}
      </div>

      {/* List */}
      {visibleProjects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
          title="No projects match this filter"
          description={
            nonArchivedCount === 0
              ? `Track distinct phases or initiatives under ${appCode} (e.g. Fase A, Fase B) with their own project codes.`
              : "Switch the status filter above to view other projects."
          }
          action={
            canEdit && nonArchivedCount === 0 ? (
              <Button variant="primary" size="sm" onClick={openCreateDrawer}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Project</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {visibleProjects.map((proj) => {
            const meta = PROJECT_STATUS_META[proj.status];
            const dateLabel = proj.liveDate
              ? `Live: ${proj.liveDate.slice(0, 10)}`
              : proj.targetDate
                ? `Target: ${proj.targetDate.slice(0, 10)}`
                : "No target date";

            return (
              <button
                key={proj.id}
                type="button"
                onClick={() => openProjectDrawer(proj)}
                className={`text-left rounded-xl border p-4 transition-colors cursor-pointer space-y-2.5 ${
                  proj.archivedAt
                    ? "border-slate-200 bg-slate-50/70 hover:border-slate-300"
                    : "border-slate-200 bg-white hover:border-teal-500"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono text-xs font-semibold text-teal-900">
                      {proj.code}
                    </span>
                    <Badge variant={meta.variant} size="sm">
                      {meta.label}
                    </Badge>
                    {proj.archivedAt && (
                      <Badge variant="danger" size="sm">
                        Archived
                      </Badge>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500 tabular-nums">
                    <Calendar className="h-3 w-3" aria-hidden="true" />
                    {dateLabel}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    {proj.name}
                  </h4>
                  {proj.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600 leading-relaxed">
                      {proj.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    Lead:{" "}
                    <strong className="font-medium text-slate-700">
                      {proj.leadUser ? proj.leadUser.displayName : "Unassigned"}
                    </strong>
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Link2 className="h-3 w-3" aria-hidden="true" />
                      {proj.links.length} {proj.links.length === 1 ? "link" : "links"}
                    </span>
                    <span>
                      {proj.activityCount}{" "}
                      {proj.activityCount === 1 ? "activity" : "activities"}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Slide-over Project Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={
            drawerMode === "create" ? "Add Project" : `Project ${code}`
          }
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => !saving && !archiving && setDrawerOpen(false)}
          />
          <div className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)]">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {drawerMode === "create"
                    ? `Add Project under ${appCode}`
                    : selectedProject?.code ?? "Project Details"}
                </h3>
                <p className="text-xs text-slate-500">
                  {isDrawerReadOnly
                    ? "Read-only project view"
                    : "Project details, dates, notes, and external link cards (no file uploads)."}
                </p>
              </div>
              <button
                type="button"
                disabled={saving || archiving}
                onClick={() => setDrawerOpen(false)}
                aria-label="Close project drawer"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              id="app-project-form"
              onSubmit={handleSave}
              className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
              noValidate
            >
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                    aria-hidden="true"
                  />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="prj-code"
                    className="block text-xs font-semibold text-slate-900"
                  >
                    Project Code
                  </label>
                  <input
                    id="prj-code"
                    type="text"
                    disabled={isDrawerReadOnly || saving}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g. PRJ-MDL-A"
                    className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm uppercase text-slate-900 focus:border-teal-700 disabled:bg-slate-50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="prj-status"
                    className="block text-xs font-semibold text-slate-900"
                  >
                    Status
                  </label>
                  <select
                    id="prj-status"
                    disabled={isDrawerReadOnly || saving}
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AppProjectStatus)}
                    className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 disabled:bg-slate-50"
                  >
                    <option value="PLANNED">Planned</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="SIT_UAT">SIT / UAT</option>
                    <option value="LIVE">Live</option>
                    <option value="ON_HOLD">On Hold</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="prj-name"
                  className="block text-xs font-semibold text-slate-900"
                >
                  Project / Phase Name
                </label>
                <input
                  id="prj-name"
                  type="text"
                  disabled={isDrawerReadOnly || saving}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Fase A - Core Upgrade"
                  className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-teal-700 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label
                  htmlFor="prj-lead"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Project Lead{" "}
                  <span className="font-normal text-slate-500">(optional)</span>
                </label>
                {squadMembers.length > 0 && !isDrawerReadOnly ? (
                  <select
                    id="prj-lead"
                    disabled={saving}
                    value={leadUserId}
                    onChange={(e) => setLeadUserId(e.target.value)}
                    className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700"
                  >
                    <option value="">Unassigned</option>
                    {squadMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.displayName} (@{m.username}) —{" "}
                        {m.role === "TEAM_LEAD" ? "TL" : "Officer"}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                    {selectedProject?.leadUser
                      ? selectedProject.leadUser.displayName
                      : "Unassigned"}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="prj-start"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    Start Date
                  </label>
                  <input
                    id="prj-start"
                    type="date"
                    disabled={isDrawerReadOnly || saving}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-teal-700 disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label
                    htmlFor="prj-target"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    Target Date
                  </label>
                  <input
                    id="prj-target"
                    type="date"
                    disabled={isDrawerReadOnly || saving}
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-teal-700 disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label
                    htmlFor="prj-live"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    Live Date
                  </label>
                  <input
                    id="prj-live"
                    type="date"
                    disabled={isDrawerReadOnly || saving}
                    value={liveDate}
                    onChange={(e) => setLiveDate(e.target.value)}
                    className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-teal-700 disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="prj-desc"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Description{" "}
                  <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <textarea
                  id="prj-desc"
                  rows={2}
                  disabled={isDrawerReadOnly || saving}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Scope and objectives of this phase..."
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:border-teal-700 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label
                  htmlFor="prj-notes"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Operational Notes{" "}
                  <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <textarea
                  id="prj-notes"
                  rows={3}
                  disabled={isDrawerReadOnly || saving}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Milestones, blockers, cutover readiness notes..."
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:border-teal-700 disabled:bg-slate-50"
                />
              </div>

              {/* Link Cards */}
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">
                    Link Cards ({links.length})
                  </span>
                  {!isDrawerReadOnly && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={saving}
                      onClick={addLinkRow}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Link</span>
                    </Button>
                  )}
                </div>

                {links.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 px-3 py-3 text-xs text-slate-500">
                    No external links attached (SharePoint, Runbook, Repo, Ticket).
                  </p>
                ) : isDrawerReadOnly ? (
                  <div className="space-y-2">
                    {links.map((lnk) => (
                      <div
                        key={lnk.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">
                            {lnk.title}
                          </p>
                          {lnk.description && (
                            <p className="text-slate-600 truncate">
                              {lnk.description}
                            </p>
                          )}
                        </div>
                        {/^https?:\/\//i.test(lnk.url) && (
                          <a
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 font-medium text-teal-700 hover:underline"
                          >
                            <span>Open</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {links.map((lnk, idx) => (
                      <div
                        key={lnk.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            disabled={saving}
                            value={lnk.title}
                            onChange={(e) =>
                              updateLinkRow(idx, { title: e.target.value })
                            }
                            placeholder="Link title"
                            className="h-8 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-teal-700"
                          />
                          <select
                            disabled={saving}
                            value={lnk.category}
                            onChange={(e) =>
                              updateLinkRow(idx, {
                                category: e.target.value as LinkCategory,
                              })
                            }
                            className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-800 focus:border-teal-700"
                          >
                            {LINK_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => removeLinkRow(idx)}
                            aria-label="Remove link"
                            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <input
                          type="url"
                          disabled={saving}
                          value={lnk.url}
                          onChange={(e) =>
                            updateLinkRow(idx, { url: e.target.value })
                          }
                          placeholder="https://..."
                          className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 focus:border-teal-700"
                        />
                        <input
                          type="text"
                          disabled={saving}
                          value={lnk.description ?? ""}
                          onChange={(e) =>
                            updateLinkRow(idx, { description: e.target.value })
                          }
                          placeholder="Short description (optional)"
                          className="h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-teal-700"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </form>

            {/* Drawer Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3.5">
              <div>
                {drawerMode === "edit" &&
                  selectedProject &&
                  !selectedProject.archivedAt &&
                  canManageAccess && (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={archiving}
                      disabled={saving}
                      onClick={handleArchive}
                    >
                      <Archive className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                      <span className="text-rose-700">Archive</span>
                    </Button>
                  )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={saving || archiving}
                  onClick={() => setDrawerOpen(false)}
                >
                  {isDrawerReadOnly ? "Close" : "Cancel"}
                </Button>
                {!isDrawerReadOnly && (
                  <Button
                    type="submit"
                    form="app-project-form"
                    variant="primary"
                    size="sm"
                    loading={saving}
                    disabled={archiving}
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {drawerMode === "create" ? "Create Project" : "Save Project"}
                    </span>
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
