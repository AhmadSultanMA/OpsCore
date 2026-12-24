"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  MessageSquareWarning,
  Pencil,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import type { Role } from "@prisma/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import {
  ActivityFilters,
  type ActivityFilterState,
} from "./ActivityFilters";
import { ActivityFormModal } from "./ActivityFormModal";
import {
  ActivityCategoryBadge,
  ActivityStatusBadge,
  type ActivityAppOption,
  type ActivityMemberOption,
  type ActivityProjectOption,
  type ActivityRecord,
  type ActivitySquadOption,
} from "./StatusBadge";

const DEFAULT_FILTERS: ActivityFilterState = {
  q: "",
  squadId: "ALL",
  appId: "ALL",
  picId: "ALL",
  category: "ALL",
  status: "ALL",
  dateFrom: "",
  dateTo: "",
};

export interface ActivitiesWorkspaceProps {
  userRole: Role;
  currentUserId: string;
  userSquadId: string | null;
  scopeLabel: string;
  initialActivities: ActivityRecord[];
  initialTotal: number;
  squads: ActivitySquadOption[];
  apps: ActivityAppOption[];
  projects?: ActivityProjectOption[];
  members: ActivityMemberOption[];
  initialSquadFilter?: string;
}

export function ActivitiesWorkspace({
  userRole,
  currentUserId,
  userSquadId,
  scopeLabel,
  initialActivities,
  initialTotal,
  squads,
  apps,
  projects = [],
  members,
  initialSquadFilter = "ALL",
}: ActivitiesWorkspaceProps) {
  const { toast } = useToast();
  const isAdmin = userRole === "ADMIN";

  const [activities, setActivities] = useState<ActivityRecord[]>(initialActivities);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(Math.max(1, Math.ceil(initialTotal / 25)));
  const [filters, setFilters] = useState<ActivityFilterState>({
    ...DEFAULT_FILTERS,
    squadId: isAdmin ? initialSquadFilter : "ALL",
  });
  const [loading, setLoading] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityRecord | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ActivityRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isFirstRender = useRef(true);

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
        params.set("page", String(page));
        params.set("limit", "25");
        if (filters.q.trim()) params.set("q", filters.q.trim());
        if (isAdmin && filters.squadId !== "ALL") {
          params.set("squadId", filters.squadId);
        }
        if (filters.appId !== "ALL") params.set("appId", filters.appId);
        if (filters.picId !== "ALL") params.set("picId", filters.picId);
        if (filters.category !== "ALL") params.set("category", filters.category);
        if (filters.status !== "ALL") params.set("status", filters.status);
        if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
        if (filters.dateTo) params.set("dateTo", filters.dateTo);

        const res = await fetch(`/api/activities?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        setActivities(data.activities ?? []);
        setTotal(data.pagination?.total ?? 0);
        setTotalPages(data.pagination?.totalPages ?? 1);
      } catch (err) {
        if ((err as { name?: string }).name !== "AbortError") {
          toast({
            variant: "error",
            title: "Could not load activities",
            description: "Please try again.",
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
  }, [filters, page, isAdmin, toast]);

  function handleFilterChange(patch: Partial<ActivityFilterState>) {
    setPage(1);
    setFilters((prev) => ({ ...prev, ...patch }));
  }

  function handleResetFilters() {
    setPage(1);
    setFilters(DEFAULT_FILTERS);
  }

  function canEditRow(row: ActivityRecord): boolean {
    if (row.createdById === currentUserId) return true;
    return userRole === "TEAM_LEAD" && row.squadId === userSquadId;
  }

  async function handleSubmitForApproval(row: ActivityRecord) {
    setSubmittingId(row.id);
    try {
      const res = await fetch(`/api/activities/${row.id}/submit`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Submission failed",
          description: data.error ?? "Unable to submit activity.",
        });
        return;
      }
      setActivities((prev) =>
        prev.map((item) => (item.id === row.id ? data.activity : item))
      );
      toast({
        variant: "success",
        title: "Activity submitted",
        description: "Sent to TL for review.",
      });
    } catch {
      toast({
        variant: "error",
        title: "Network error",
        description: "Could not reach the server.",
      });
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/activities/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Delete failed",
          description: data.error ?? "Unable to delete draft.",
        });
        return;
      }
      setActivities((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setTotal((prev) => Math.max(0, prev - 1));
      toast({
        variant: "info",
        title: "Draft deleted",
      });
      setDeleteTarget(null);
    } catch {
      toast({
        variant: "error",
        title: "Network error",
        description: "Could not reach the server.",
      });
    } finally {
      setDeleting(false);
    }
  }

  function handleSaved(
    saved: ActivityRecord,
    isNew: boolean,
    resetFromApproved: boolean,
    resubmitted: boolean
  ) {
    if (isNew) {
      setActivities((prev) => [saved, ...prev]);
      setTotal((prev) => prev + 1);
      toast({
        variant: "success",
        title:
          saved.status === "SUBMITTED"
            ? "Activity logged & submitted"
            : "Draft saved",
      });
    } else {
      setActivities((prev) =>
        prev.map((item) => (item.id === saved.id ? saved : item))
      );
      toast({
        variant: resetFromApproved ? "info" : "success",
        title: resubmitted
          ? "Revised & resubmitted for approval"
          : resetFromApproved
            ? "Saved and reset to Submitted"
            : "Activity updated",
        description: resetFromApproved
          ? "Because this activity was previously approved, it now requires re-approval."
          : resubmitted
            ? "Sent back to your TL with your revision details."
            : undefined,
      });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
            Team Activities
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
            {total} {total === 1 ? "activity" : "activities"} · {scopeLabel}
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Log Activity</span>
        </Button>
      </div>

      <ActivityFilters
        isAdmin={isAdmin}
        filters={filters}
        loading={loading}
        squads={squads}
        apps={apps}
        members={members}
        onChange={handleFilterChange}
        onReset={handleResetFilters}
      />

      {activities.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" aria-hidden="true" />}
          title="No activities found"
          description="Try clearing active filters, or log a new daily activity for your team."
          action={
            <Button variant="secondary" size="sm" onClick={handleResetFilters}>
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[960px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-4 py-3 w-[125px]">Date / Week</th>
                <th className="px-4 py-3 w-[170px]">App &amp; Category</th>
                <th className="px-4 py-3">Activity &amp; Keterangan</th>
                <th className="px-4 py-3 w-[155px]">PICs</th>
                <th className="px-4 py-3 w-[105px]">Progress</th>
                <th className="px-4 py-3 w-[160px]">Status</th>
                <th className="px-4 py-3 w-[145px] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 align-top">
              {activities.map((row) => {
                const editable = canEditRow(row);
                const isRevisionRequested = row.status === "REVISION_REQUESTED";
                const canSubmitDraft = editable && row.status === "DRAFT";
                const canDelete = editable && row.status === "DRAFT";

                return (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {row.activityDate.slice(0, 10)}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                        {row.weekKey}
                      </div>
                      {isAdmin && (
                        <div className="mt-1 font-mono text-[11px] font-medium text-teal-800">
                          {row.squad.code}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3 space-y-1.5">
                      <div className="font-medium text-slate-900">
                        {row.application ? (
                          row.project ? (
                            <span
                              title={`${row.application.name} - ${row.project.name}`}
                              className="inline-flex items-center rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-teal-900"
                            >
                              {row.application.code} · {row.project.code}
                            </span>
                          ) : (
                            <span className="font-mono text-xs font-semibold text-teal-900">
                              {row.application.code}
                            </span>
                          )
                        ) : (
                          <span className="text-xs text-slate-600">
                            Team-wide / General
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <ActivityCategoryBadge category={row.category} />
                        {row.ticketRef && (
                          <Badge variant="neutral" size="sm" className="font-mono">
                            {row.ticketRef}
                          </Badge>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3 space-y-1.5 max-w-[380px]">
                      <p className="font-medium text-slate-900 leading-snug">
                        {row.title}
                      </p>
                      <p className="text-xs text-slate-600 whitespace-pre-wrap line-clamp-3 leading-relaxed">
                        {row.description}
                      </p>
                      {row.keyUpdate && (
                        <p className="text-xs text-slate-700">
                          <span className="font-semibold text-slate-800">
                            Key update:
                          </span>{" "}
                          {row.keyUpdate}
                        </p>
                      )}
                      {row.status === "REVISION_REQUESTED" && row.reviewComment && (
                        <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs text-amber-950">
                          <MessageSquareWarning
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700"
                            aria-hidden="true"
                          />
                          <div>
                            <span className="font-semibold">
                              Revision requested:
                            </span>{" "}
                            {row.reviewComment}
                          </div>
                        </div>
                      )}
                      {row.status === "SUBMITTED" &&
                        row.revisionCount > 0 &&
                        (row.lastRevisionComment || row.resubmissionNote) && (
                          <div className="mt-2 space-y-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-600">
                            {row.lastRevisionComment && (
                              <p>
                                <span className="font-semibold text-slate-700">
                                  Previous feedback (addressed):
                                </span>{" "}
                                {row.lastRevisionComment}
                              </p>
                            )}
                            {row.resubmissionNote && (
                              <p>
                                <span className="font-semibold text-slate-700">
                                  What was revised:
                                </span>{" "}
                                {row.resubmissionNote}
                              </p>
                            )}
                          </div>
                        )}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {row.pics.map((pic) => (
                          <span
                            key={pic.id}
                            className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700"
                          >
                            {pic.user.displayName}
                          </span>
                        ))}
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-400">
                        By {row.createdBy.displayName}
                      </p>
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
                        {row.progressPct}%
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-teal-700"
                          style={{ width: `${row.progressPct}%` }}
                        />
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <ActivityStatusBadge
                        status={row.status}
                        isSelfApproved={row.isSelfApproved}
                        revisionCount={row.revisionCount}
                      />
                      {row.approvedBy && row.status === "APPROVED" && (
                        <p className="mt-1 text-[11px] text-slate-500">
                          By {row.approvedBy.displayName}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        {editable && isRevisionRequested && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => {
                              setEditing(row);
                              setFormOpen(true);
                            }}
                          >
                            <Send className="h-3 w-3" aria-hidden="true" />
                            <span>Revise &amp; Resubmit</span>
                          </Button>
                        )}
                        {canSubmitDraft && (
                          <Button
                            variant="primary"
                            size="sm"
                            loading={submittingId === row.id}
                            onClick={() => handleSubmitForApproval(row)}
                          >
                            <Send className="h-3 w-3" aria-hidden="true" />
                            <span>Submit</span>
                          </Button>
                        )}
                        {editable && !isRevisionRequested && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditing(row);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label="Delete draft"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => setDeleteTarget(row)}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span className="tabular-nums">
            Page {page} of {totalPages} ({total} total)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Previous</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}

      <ActivityFormModal
        open={formOpen}
        userRole={userRole}
        currentUserId={currentUserId}
        userSquadId={userSquadId}
        activity={editing}
        squads={squads}
        apps={apps}
        projects={projects}
        members={members}
        onClose={() => setFormOpen(false)}
        onSaved={handleSaved}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete draft activity?"
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={deleting}
              onClick={handleConfirmDelete}
            >
              Delete Draft
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700">
          Delete draft{" "}
          <strong className="font-semibold text-slate-900">
            {deleteTarget?.title}
          </strong>
          ? This action cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
