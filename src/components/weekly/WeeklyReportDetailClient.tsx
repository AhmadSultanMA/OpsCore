"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  FileBarChart2,
  MessageSquareWarning,
  RefreshCw,
  Save,
  Send,
} from "lucide-react";
import type { Role, WeeklyReportStatus } from "@prisma/client";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { WeeklyStatusBadge } from "./HighlightBadge";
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
    items: (r.items ?? []).map((item) => ({
      ...item,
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
  const { toast } = useToast();
  const [report, setReport] = useState<WeeklyReportDetailData>(initialReport);
  const [summaryDraft, setSummaryDraft] = useState(
    initialReport.executiveSummary ?? ""
  );
  const [savingSummary, setSavingSummary] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isEditable =
    isOwnSquadTl &&
    (report.status === "DRAFT" || report.status === "REVISION_REQUESTED");
  const isAdmin = userRole === "ADMIN";
  const summaryDirty = summaryDraft !== (report.executiveSummary ?? "");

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
      toast({
        variant: "success",
        title: "Submitted to Department Head",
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
            </div>

            <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
              {report.periodLabel} — {report.squad.name}
            </h2>

            <p className="text-xs text-slate-500 tabular-nums">
              Week window: {report.weekStartDate.slice(0, 10)} to{" "}
              {report.weekEndDate.slice(0, 10)} · {report.items.length}{" "}
              {report.items.length === 1 ? "item" : "items"} · {highlightCount}{" "}
              highlighted · {selfApprovedCount} TL self-approved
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
                <span>Submit to Dept Head</span>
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
          onReviewed={(updated) =>
            setReport(normalizeReport(updated as Record<string, unknown>))
          }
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
        <h3 className="text-sm font-semibold text-slate-900">
          Synced Weekly Rollup Items ({report.items.length})
        </h3>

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
            items={report.items}
            canEdit={isEditable}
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
    </div>
  );
}
