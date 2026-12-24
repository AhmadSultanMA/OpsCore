"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  History,
  MessageSquareWarning,
  ShieldCheck,
} from "lucide-react";
import type { Role } from "@prisma/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import {
  ActivityCategoryBadge,
  ActivityStatusBadge,
  type ActivityRecord,
  type ActivitySquadOption,
} from "@/components/activities/StatusBadge";

export interface ApprovalsQueueProps {
  userRole: Role;
  currentUserId: string;
  scopeLabel: string;
  initialItems: ActivityRecord[];
  squads: ActivitySquadOption[];
}

export function ApprovalsQueue({
  userRole,
  currentUserId,
  scopeLabel,
  initialItems,
  squads,
}: ApprovalsQueueProps) {
  const router = useRouter();
  const { toast } = useToast();
  const isAdmin = userRole === "ADMIN";
  const isTeamLead = userRole === "TEAM_LEAD";

  const [items, setItems] = useState<ActivityRecord[]>(initialItems);
  const [activeTab, setActiveTab] = useState<"team" | "mine">("team");
  const [onlyRevised, setOnlyRevised] = useState(false);
  const [squadFilter, setSquadFilter] = useState("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [revisionTarget, setRevisionTarget] = useState<ActivityRecord | null>(
    null
  );
  const [reviewComment, setReviewComment] = useState("");
  const [revisionError, setRevisionError] = useState<string | null>(null);
  const [submittingRevision, setSubmittingRevision] = useState(false);

  const teamItems = useMemo(
    () => items.filter((item) => item.createdById !== currentUserId),
    [items, currentUserId]
  );

  const myItems = useMemo(
    () => items.filter((item) => item.createdById === currentUserId),
    [items, currentUserId]
  );

  const revisedCount = useMemo(() => {
    const base = isAdmin
      ? squadFilter === "ALL"
        ? items
        : items.filter((i) => i.squadId === squadFilter)
      : activeTab === "team"
        ? teamItems
        : myItems;
    return base.filter((i) => i.revisionCount > 0).length;
  }, [isAdmin, squadFilter, items, activeTab, teamItems, myItems]);

  const visibleItems = useMemo(() => {
    const base = isAdmin
      ? squadFilter === "ALL"
        ? items
        : items.filter((i) => i.squadId === squadFilter)
      : activeTab === "team"
        ? teamItems
        : myItems;
    return onlyRevised ? base.filter((i) => i.revisionCount > 0) : base;
  }, [isAdmin, squadFilter, items, activeTab, teamItems, myItems, onlyRevised]);

  async function handleApprove(item: ActivityRecord) {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/activities/${item.id}/approve`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Approval failed",
          description: data.error ?? "Unable to approve activity.",
        });
        return;
      }
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      router.refresh();
      toast({
        variant: "success",
        title: "Activity approved",
        description: `${item.title} is now ready for weekly rollup sync.`,
      });
    } catch {
      toast({
        variant: "error",
        title: "Network error",
        description: "Could not reach the server.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleSelfApprove(item: ActivityRecord) {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/activities/${item.id}/self-approve`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Self-approve failed",
          description: data.error ?? "Unable to self-approve activity.",
        });
        return;
      }
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      router.refresh();
      toast({
        variant: "success",
        title: "Self-approved",
        description:
          "Tagged Self-Approved for Pak Suhendra's weekly review.",
      });
    } catch {
      toast({
        variant: "error",
        title: "Network error",
        description: "Could not reach the server.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubmitRevision() {
    if (!revisionTarget) return;
    if (!reviewComment.trim()) {
      setRevisionError("Enter a clear revision comment for the author.");
      return;
    }

    setRevisionError(null);
    setSubmittingRevision(true);
    try {
      const res = await fetch(
        `/api/activities/${revisionTarget.id}/request-revision`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reviewComment: reviewComment.trim() }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRevisionError(data.error ?? "Failed to request revision.");
        return;
      }
      setItems((prev) => prev.filter((row) => row.id !== revisionTarget.id));
      router.refresh();
      toast({
        variant: "info",
        title: "Returned for revision",
        description: `Sent back to ${revisionTarget.createdBy.displayName} with your comment.`,
      });
      setRevisionTarget(null);
      setReviewComment("");
    } catch {
      setRevisionError("Could not reach the server. Please try again.");
    } finally {
      setSubmittingRevision(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
              Daily Approval Queue
            </h2>
            <Badge
              variant={items.length > 0 ? "warning" : "success"}
              size="md"
            >
              {items.length} pending
            </Badge>
          </div>
          <p className="mt-0.5 text-sm text-slate-600">{scopeLabel}</p>
        </div>

        <Link
          href="/activities"
          className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          View All Squad Activities
        </Link>
      </div>

      {isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          <span>
            Read-only audit view across all squads. Daily activity approvals are
            performed by each Squad Team Lead.
          </span>
          <select
            aria-label="Filter pending items by squad"
            value={squadFilter}
            onChange={(e) => setSquadFilter(e.target.value)}
            className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-teal-700"
          >
            <option value="ALL">All Squads ({items.length})</option>
            {squads.map((sq) => (
              <option key={sq.id} value={sq.id}>
                {sq.code} — {sq.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {isTeamLead && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Approval queue sections"
            className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "team"}
              onClick={() => setActiveTab("team")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                activeTab === "team"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>Team Submissions</span>
              <Badge
                variant={teamItems.length > 0 ? "info" : "neutral"}
                size="sm"
              >
                {teamItems.length}
              </Badge>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "mine"}
              onClick={() => setActiveTab("mine")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                activeTab === "mine"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>My Submitted Logs</span>
              <Badge
                variant={myItems.length > 0 ? "warning" : "neutral"}
                size="sm"
              >
                {myItems.length}
              </Badge>
            </button>
          </div>

          <button
            type="button"
            aria-pressed={onlyRevised}
            onClick={() => setOnlyRevised((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              onlyRevised
                ? "border-teal-700 bg-teal-50 text-teal-900"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Needs Re-approval</span>
            <Badge variant={onlyRevised ? "primary" : "neutral"} size="sm">
              {revisedCount}
            </Badge>
          </button>
        </div>
      )}

      {visibleItems.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-5 w-5" aria-hidden="true" />}
          title={
            isAdmin
              ? "No pending daily submissions"
              : activeTab === "team"
                ? "Team approval queue is clear"
                : "No submitted logs of your own awaiting self-approval"
          }
          description={
            isAdmin
              ? "All submitted daily activities across squads have been reviewed."
              : activeTab === "team"
                ? "All submitted Officer activities in your squad have been reviewed."
                : "When you log and submit your own daily activity in Squad Activities, it will appear here for explicit Self-Approval."
          }
        />
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const isOwnLog = item.createdById === currentUserId;
            const isBusy = busyId === item.id;

            return (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                        {item.activityDate.slice(0, 10)} · {item.weekKey}
                      </span>
                      {isAdmin && (
                        <Badge variant="primary" size="sm" className="font-mono">
                          {item.squad.code}
                        </Badge>
                      )}
                      {item.application ? (
                        <span className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono text-xs font-semibold text-teal-900">
                          {item.application.code}
                        </span>
                      ) : (
                        <Badge variant="neutral" size="sm">
                          Squad-wide / General
                        </Badge>
                      )}
                      <ActivityCategoryBadge category={item.category} />
                      {item.ticketRef && (
                        <Badge variant="neutral" size="sm" className="font-mono">
                          {item.ticketRef}
                        </Badge>
                      )}
                      <ActivityStatusBadge status={item.status} />
                      {item.revisionCount > 0 && (
                        <Badge variant="primary" size="sm">
                          <History className="h-3 w-3" aria-hidden="true" />
                          <span>Revised (v{item.revisionCount})</span>
                        </Badge>
                      )}
                    </div>

                    <h3 className="text-base font-semibold text-slate-900">
                      {item.title}
                    </h3>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono text-sm font-semibold text-teal-800 tabular-nums">
                      {item.progressPct}%
                    </span>
                    <p className="text-xs text-slate-500">
                      Author: {item.createdBy.displayName}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {item.description}
                </p>

                {(item.keyUpdate || item.nextWeekPlan) && (
                  <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs sm:grid-cols-2">
                    {item.keyUpdate && (
                      <div>
                        <span className="font-semibold text-slate-700">
                          Key update:{" "}
                        </span>
                        <span className="text-slate-600">{item.keyUpdate}</span>
                      </div>
                    )}
                    {item.nextWeekPlan && (
                      <div>
                        <span className="font-semibold text-slate-700">
                          Next week plan:{" "}
                        </span>
                        <span className="text-slate-600">
                          {item.nextWeekPlan}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {item.revisionCount > 0 &&
                  (item.lastRevisionComment || item.resubmissionNote) && (
                    <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:grid-cols-2">
                      <div>
                        <p className="font-semibold text-slate-700">
                          Previous feedback requested
                        </p>
                        <p className="mt-0.5 text-slate-600">
                          {item.lastRevisionComment || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-700">
                          Author&apos;s revision note
                        </p>
                        <p className="mt-0.5 text-slate-800">
                          {item.resubmissionNote || "No revision note provided."}
                        </p>
                      </div>
                    </div>
                  )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                    <span className="font-medium text-slate-500">PICs:</span>
                    {item.pics.map((p) => (
                      <span
                        key={p.id}
                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-700"
                      >
                        {p.user.displayName}
                      </span>
                    ))}
                  </div>

                  {isTeamLead && !isOwnLog && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => {
                          setRevisionTarget(item);
                          setReviewComment("");
                          setRevisionError(null);
                        }}
                      >
                        <MessageSquareWarning
                          className="h-3.5 w-3.5 text-amber-700"
                          aria-hidden="true"
                        />
                        <span>Request Revision</span>
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        loading={isBusy}
                        onClick={() => handleApprove(item)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approve</span>
                      </Button>
                    </div>
                  )}

                  {isTeamLead && isOwnLog && (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs text-amber-800">
                        Will be tagged Self-Approved for Pak Suhendra&apos;s
                        weekly review
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        loading={isBusy}
                        onClick={() => handleSelfApprove(item)}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Self-Approve</span>
                      </Button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(revisionTarget)}
        onClose={() => !submittingRevision && setRevisionTarget(null)}
        title="Request Revision"
        description={
          revisionTarget
            ? `Return "${revisionTarget.title}" to ${revisionTarget.createdBy.displayName} for updates.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={submittingRevision}
              onClick={() => setRevisionTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={submittingRevision}
              onClick={handleSubmitRevision}
            >
              Return for Revision
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {revisionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <span>{revisionError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="revision-comment"
              className="block text-xs font-medium text-slate-800"
            >
              Revision Comment (required)
            </label>
            <textarea
              id="revision-comment"
              rows={3}
              autoFocus
              disabled={submittingRevision}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Explain what needs to be clarified or updated before approval..."
              className="mt-1.5 block w-full rounded-lg border border-slate-300 p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
