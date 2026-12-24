"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  FileBarChart2,
  MessageSquareWarning,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
} from "lucide-react";
import type { Role, WeeklyReportStatus } from "@prisma/client";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { WeeklyStatusBadge, WeeklyUpdatedBadge } from "./HighlightBadge";
import { ReviewActionBar } from "./ReviewActionBar";
import {
  WeeklyRollupTable,
  type RollupItemData,
} from "./WeeklyRollupTable";

export interface WeeklyReportDetailData {
  id: string;
  squadId: string;
  weekKey: string;
  periodLabel: string;
  weekStartDate: string;
  weekEndDate: string;
  status: WeeklyReportStatus;
  executiveSummary: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewComment: string | null;
  submissionCount: number;
  previousSubmittedAt: string | null;
  updateNote: string | null;
  version: number;
  squad: {
    id: string;
    code: string;
    name: string;
    unit: { code: string; name: string };
  };
  submittedBy: { displayName: string } | null;
  reviewedBy: { displayName: string } | null;
  items: RollupItemData[];
}

function normalizeReport(raw: Record<string, unknown>): WeeklyReportDetailData {
  const r = raw as unknown as WeeklyReportDetailData;
  return {
    ...r,
    weekStartDate:
      typeof r.weekStartDate === "string"
        ? r.weekStartDate
        : new Date(r.weekStartDate).toISOString(),
    weekEndDate:
      typeof r.weekEndDate === "string"
        ? r.weekEndDate
        : new Date(r.weekEndDate).toISOString(),
    submittedAt: r.submittedAt
      ? typeof r.submittedAt === "string"
        ? r.submittedAt
        : new Date(r.submittedAt).toISOString()
      : null,
    reviewedAt: r.reviewedAt
      ? typeof r.reviewedAt === "string"
        ? r.reviewedAt
        : new Date(r.reviewedAt).toISOString()
      : null,
    previousSubmittedAt: r.previousSubmittedAt
      ? typeof r.previousSubmittedAt === "string"
        ? r.previousSubmittedAt
        : new Date(r.previousSubmittedAt).toISOString()
      : null,
    submissionCount: typeof r.submissionCount === "number" ? r.submissionCount : 0,
    updateNote: r.updateNote ?? null,
    items: (r.items ?? []).map((item) => ({
      ...item,
      addedInRound: typeof item.addedInRound === "number" ? item.addedInRound : 1,
      dailyActivity: item.dailyActivity
        ? {
            ...item.dailyActivity,
            activityDate:
              typeof item.dailyActivity.activityDate === "string"
                ? item.dailyActivity.activityDate
                : new Date(item.dailyActivity.activityDate).toISOString(),
          }
        : null,
    })),
  };
}

export interface WeeklyReportDetailClientProps {
  userRole: Role;
  isOwnSquadTl: boolean;
  initialReport: WeeklyReportDetailData;
}

export function WeeklyReportDetailClient({
  userRole,
  isOwnSquadTl,
  initialReport,
}: WeeklyReportDetailClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [report, setReport] = useState<WeeklyReportDetailData>(initialReport);
  const [summaryDraft, setSummaryDraft] = useState(
    initialReport.executiveSummary ?? ""
  );
  const [updateNoteDraft, setUpdateNoteDraft] = useState(
    initialReport.updateNote ?? ""
  );
  const [savingSummary, setSavingSummary] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [reopenConfirmOpen, setReopenConfirmOpen] = useState(false);
  const [showOnlyNew, setShowOnlyNew] = useState(false);

  const isEditable =
    isOwnSquadTl &&
    (report.status === "DRAFT" || report.status === "REVISION_REQUESTED");
  const canWithdrawSubmitted = isOwnSquadTl && report.status === "SUBMITTED";
  const canReopenApproved = isOwnSquadTl && report.status === "APPROVED";
  const isResubmissionDraft = isEditable && report.submissionCount >= 1;
  const isAdmin = userRole === "ADMIN";
  const summaryDirty = summaryDraft !== (report.executiveSummary ?? "");

  const activeNewRound = useMemo(() => {
    if (report.status === "DRAFT" || report.status === "REVISION_REQUESTED") {
      return report.submissionCount >= 1 ? report.submissionCount + 1 : null;
    }
    return report.submissionCount > 1 ? report.submissionCount : null;
  }, [report.status, report.submissionCount]);

  const newItemsCount = useMemo(() => {
    if (activeNewRound === null) return 0;
    return report.items.filter((i) => i.addedInRound === activeNewRound).length;
  }, [report.items, activeNewRound]);

  const visibleItems = useMemo(() => {
    if (!showOnlyNew || activeNewRound === null) return report.items;
    return report.items.filter((i) => i.addedInRound === activeNewRound);
  }, [report.items, showOnlyNew, activeNewRound]);

  async function handleWithdrawOrReopen() {
    setReopening(true);
    try {
      const res = await fetch(`/api/weekly-reports/${report.id}/reopen`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Could not reopen weekly report",
          description: data.error ?? "Unable to return report to Draft.",
        });
        return;
      }
      const normalized = normalizeReport(data.report);
      setReport(normalized);
      setSummaryDraft(normalized.executiveSummary ?? "");
      setUpdateNoteDraft(normalized.updateNote ?? "");
      setReopenConfirmOpen(false);
      router.refresh();
      const added = data.sync?.added ?? 0;
      toast({
        variant: "success",
        title:
          data.previousStatus === "APPROVED"
            ? "Approved report reopened & synced"
            : "Submission withdrawn & synced",
        description:
          added > 0
            ? `${added} newly approved daily ${added === 1 ? "activity was" : "activities were"} added and highlighted.`
            : "Report is back in Draft. You can sync newly approved daily logs and resubmit.",
      });
    } catch {
      toast({
        variant: "error",
        title: "Network error",
        description: "Could not reach the server.",
      });
    } finally {
      setReopening(false);
    }
  }

  async function handleSync() {
    setSyncing(true);
    try {
      const res = await fetch(`/api/weekly-reports/${report.id}/sync`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Sync failed",
          description: data.error ?? "Unable to sync approved daily logs.",
        });
        return;
      }
      const normalized = normalizeReport(data.report);
      setReport(normalized);
      toast({
        variant: "success",
        title: "Daily logs synced",
        description: `${data.sync?.added ?? 0} added, ${data.sync?.removed ?? 0} pruned (${data.sync?.total ?? normalized.items.length} total items).`,
      });
    } catch {
      toast({
        variant: "error",
        title: "Network error",
        description: "Could not reach the server.",
      });
    } finally {
      setSyncing(false);
    }
  }

  async function handleSaveSummary() {
    setSavingSummary(true);
    try {
      const res = await fetch(`/api/weekly-reports/${report.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version: report.version,
          executiveSummary: summaryDraft.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Save failed",
          description: data.error ?? "Unable to save executive summary.",
        });
        return;
      }
      const normalized = normalizeReport(data.report);
      setReport(normalized);
      setSummaryDraft(normalized.executiveSummary ?? "");
      toast({
        variant: "success",
        title: "Executive summary saved",
      });
    } catch {
      toast({
        variant: "error",
        title: "Network error",
        description: "Could not reach the server.",
      });
    } finally {
      setSavingSummary(false);
    }
  }

  async function handleSubmitReport() {
    setSubmitting(true);
    try {
      if (summaryDirty) {
        const sumRes = await fetch(`/api/weekly-reports/${report.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            version: report.version,
            executiveSummary: summaryDraft.trim() || null,
          }),
        });
        if (!sumRes.ok) {
          const sumErr = await sumRes.json().catch(() => ({}));
          toast({
            variant: "error",
            title: "Save failed before submission",
            description: sumErr.error ?? "Could not save executive summary.",
          });
          return;
        }
      }

      const res = await fetch(`/api/weekly-reports/${report.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          updateNote: isResubmissionDraft
            ? updateNoteDraft.trim() || null
            : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Submit failed",
          description: data.error ?? "Unable to submit weekly report.",
        });
        return;
      }
      const normalized = normalizeReport(data.report);
      setReport(normalized);
      setSummaryDraft(normalized.executiveSummary ?? "");
      setUpdateNoteDraft(normalized.updateNote ?? "");
      router.refresh();
      toast({
        variant: "success",
        title:
          normalized.submissionCount > 1
            ? `Updated report (v${normalized.submissionCount}) submitted`
            : "Submitted to Department Head",
        description: `${normalized.squad.code} · ${normalized.weekKey} is now ready for Pak Suhendra's review.`,
      });
    } catch {
      toast({
        variant: "error",
        title: "Network error",
        description: "Could not reach the server.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const selfApprovedCount = report.items.filter(
    (i) => i.dailyActivity?.isSelfApproved
  ).length;
  const highlightCount = report.items.filter((i) => i.isHighlight).length;

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/weekly"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Weekly Reports</span>
        </Link>
      </div>

      {/* Header */}
      <header className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-teal-900 tabular-nums">
                {report.weekKey}
              </span>
              <span className="font-mono text-xs font-semibold text-slate-700">
                {report.squad.code} · {report.squad.unit.code}
              </span>
              <WeeklyStatusBadge status={report.status} />
              <WeeklyUpdatedBadge
                submissionCount={report.submissionCount}
                newItemsCount={newItemsCount}
                status={report.status}
              />
            </div>

            <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
              {report.periodLabel} — {report.squad.name}
            </h2>

            <p className="text-xs text-slate-500 tabular-nums">
              Week window: {report.weekStartDate.slice(0, 10)} to{" "}
              {report.weekEndDate.slice(0, 10)} · {report.items.length}{" "}
              {report.items.length === 1 ? "item" : "items"}
              {newItemsCount > 0 ? ` (${newItemsCount} newly added)` : ""} ·{" "}
              {highlightCount} highlighted · {selfApprovedCount} TL self-approved
            </p>
          </div>

          {isEditable && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                loading={syncing}
                disabled={submitting}
                onClick={handleSync}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Sync Approved Daily Logs</span>
              </Button>
              <Button
                variant="primary"
                loading={submitting}
                disabled={syncing}
                onClick={handleSubmitReport}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isResubmissionDraft
                    ? "Submit Updated Report"
                    : "Submit to Dept Head"}
                </span>
              </Button>
            </div>
          )}

          {canWithdrawSubmitted && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                loading={reopening}
                onClick={handleWithdrawOrReopen}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Withdraw &amp; Resync</span>
              </Button>
            </div>
          )}

          {canReopenApproved && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                loading={reopening}
                onClick={() => setReopenConfirmOpen(true)}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reopen &amp; Resync</span>
              </Button>
            </div>
          )}
        </div>

        {(report.submittedBy || report.reviewedBy) && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
            {report.submittedBy && (
              <span>
                Submitted by{" "}
                <strong className="font-medium text-slate-700">
                  {report.submittedBy.displayName}
                </strong>
              </span>
            )}
            {report.reviewedBy && (
              <span>
                Reviewed by{" "}
                <strong className="font-medium text-slate-700">
                  {report.reviewedBy.displayName}
                </strong>
              </span>
            )}
          </div>
        )}

        {report.status === "REVISION_REQUESTED" && report.reviewComment && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-3 text-sm text-amber-950">
            <MessageSquareWarning
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">
                Department Head Revision Note
              </p>
              <p className="mt-0.5 text-xs text-amber-900 whitespace-pre-wrap">
                {report.reviewComment}
              </p>
            </div>
          </div>
        )}

        {isResubmissionDraft && (
          <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3.5 space-y-2">
            <label
              htmlFor="weekly-update-note"
              className="block text-xs font-semibold text-sky-950"
            >
              Update Note for Pak Suhendra{" "}
              <span className="font-normal text-sky-800">
                (shown with the &quot;Updated&quot; badge upon resubmission)
              </span>
            </label>
            <input
              id="weekly-update-note"
              type="text"
              disabled={submitting}
              value={updateNoteDraft}
              onChange={(e) => setUpdateNoteDraft(e.target.value)}
              placeholder="e.g. Added late-week deployment & hotfix activities approved after initial submit..."
              className="block h-9 w-full rounded-lg border border-sky-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
            />
          </div>
        )}

        {!isEditable && report.submissionCount > 1 && report.updateNote && !isAdmin && (
          <div className="rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-950">
            <span className="font-semibold">
              Update note (v{report.submissionCount}):
            </span>{" "}
            {report.updateNote}
          </div>
        )}

        {report.status === "APPROVED" && report.reviewComment && (
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <div>
              <span className="font-semibold">Approval note:</span>{" "}
              {report.reviewComment}
            </div>
          </div>
        )}
      </header>

      {/* Dept Head Review Action Bar */}
      {isAdmin && report.status === "SUBMITTED" && (
        <ReviewActionBar
          reportId={report.id}
          weekKey={report.weekKey}
          squadCode={report.squad.code}
          submissionCount={report.submissionCount}
          newItemsCount={newItemsCount}
          updateNote={report.updateNote}
          onReviewed={(updated) => {
            setReport(normalizeReport(updated as Record<string, unknown>));
            router.refresh();
          }}
        />
      )}

      {/* Executive Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            Executive Summary
          </h3>
          {isEditable && (
            <Button
              variant={summaryDirty ? "primary" : "secondary"}
              size="sm"
              disabled={!summaryDirty}
              loading={savingSummary}
              onClick={handleSaveSummary}
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save Summary</span>
            </Button>
          )}
        </div>

        {isEditable ? (
          <textarea
            rows={3}
            value={summaryDraft}
            onChange={(e) => setSummaryDraft(e.target.value)}
            placeholder="Summarize key squad deliverables, stability metrics, and operational risks for this week..."
            className="block w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
          />
        ) : (
          <p className="max-w-[80ch] text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
            {report.executiveSummary || "No executive summary recorded."}
          </p>
        )}
      </section>

      {/* Rollup Items */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            Synced Weekly Rollup Items ({visibleItems.length}
            {showOnlyNew ? ` of ${report.items.length}` : ""})
          </h3>

          {newItemsCount > 0 && (
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setShowOnlyNew(false)}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  !showOnlyNew
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                All Items ({report.items.length})
              </button>
              <button
                type="button"
                onClick={() => setShowOnlyNew(true)}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  showOnlyNew
                    ? "bg-sky-700 text-white"
                    : "text-sky-800 hover:text-sky-950"
                }`}
              >
                Newly Added (+{newItemsCount})
              </button>
            </div>
          )}
        </div>

        {report.items.length === 0 ? (
          <EmptyState
            icon={<FileBarChart2 className="h-5 w-5" aria-hidden="true" />}
            title="No approved daily activities synced for this week"
            description={
              isEditable
                ? "Approve daily submissions in Daily Approvals first, then click Sync Approved Daily Logs."
                : "No approved daily activities were synced into this weekly report."
            }
            action={
              isEditable ? (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={syncing}
                  onClick={handleSync}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sync Approved Daily Logs</span>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <WeeklyRollupTable
            reportId={report.id}
            items={visibleItems}
            canEdit={isEditable}
            activeNewRound={activeNewRound}
            reportStatus={report.status}
            onItemSaved={(updatedItem) =>
              setReport((prev) => ({
                ...prev,
                items: prev.items.map((i) =>
                  i.id === updatedItem.id ? updatedItem : i
                ),
              }))
            }
          />
        )}
      </section>

      <Modal
        open={reopenConfirmOpen}
        onClose={() => !reopening && setReopenConfirmOpen(false)}
        title={`Reopen Approved Report (${report.squad.code} · ${report.weekKey})?`}
        description="Reopening resets this report from Approved back to Draft, automatically syncs newly approved daily activities for this week, and requires Pak Suhendra's re-approval once resubmitted."
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={reopening}
              onClick={() => setReopenConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={reopening}
              onClick={handleWithdrawOrReopen}
            >
              Reopen &amp; Sync Now
            </Button>
          </>
        }
      >
        <p className="text-xs text-slate-600 leading-relaxed">
          Any newly added daily activities will be marked with a{" "}
          <strong className="text-sky-900">Newly Added</strong> badge, and the
          resubmitted report will show an{" "}
          <strong className="text-sky-900">
            Updated · v{Math.max(report.submissionCount, 1) + 1}
          </strong>{" "}
          tag for Department Head review.
        </p>
      </Modal>
    </div>
  );
}
