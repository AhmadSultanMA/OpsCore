"use client";

import { useEffect, useState } from "react";
import { Save, ShieldCheck } from "lucide-react";
import type {
  ActivityCategory,
  AppProjectStatus,
  WeeklyReportStatus,
} from "@prisma/client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ActivityCategoryBadge } from "@/components/activities/StatusBadge";
import { HighlightBadge, NewlyAddedItemBadge } from "./HighlightBadge";

export interface RollupItemData {
  id: string;
  weeklyReportId: string;
  dailyActivityId: string | null;
  applicationId: string | null;
  progressFromLastWeek: string | null;
  statusThisWeek: string | null;
  nextWeekPlan: string | null;
  isHighlight: boolean;
  highlightReason: string | null;
  addedInRound: number;
  sortOrder: number;
  application: {
    id: string;
    code: string;
    name: string;
  } | null;
  dailyActivity: {
    id: string;
    activityDate: string;
    weekKey: string;
    category: ActivityCategory;
    title: string;
    description: string;
    ticketRef: string | null;
    progressPct: number;
    isSelfApproved: boolean;
    project?: {
      id: string;
      code: string;
      name: string;
      status: AppProjectStatus;
    } | null;
    createdBy: { id: string; username: string; displayName: string };
    approvedBy: { id: string; username: string; displayName: string } | null;
    pics: Array<{
      id: string;
      userId: string;
      user: { id: string; username: string; displayName: string };
    }>;
  } | null;
}

interface EditableRollupRowProps {
  reportId: string;
  item: RollupItemData;
  canEdit: boolean;
  isNewlyAdded: boolean;
  reportStatus?: WeeklyReportStatus;
  onItemSaved: (updated: RollupItemData) => void;
}

function RollupRow({
  reportId,
  item,
  canEdit,
  isNewlyAdded,
  reportStatus,
  onItemSaved,
}: EditableRollupRowProps) {
  const { toast } = useToast();
  const [progressLast, setProgressLast] = useState(
    item.progressFromLastWeek ?? ""
  );
  const [statusCurr, setStatusCurr] = useState(item.statusThisWeek ?? "");
  const [nextPlan, setNextPlan] = useState(item.nextWeekPlan ?? "");
  const [isHighlight, setIsHighlight] = useState(item.isHighlight);
  const [highlightReason, setHighlightReason] = useState(
    item.highlightReason ?? ""
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setProgressLast(item.progressFromLastWeek ?? "");
    setStatusCurr(item.statusThisWeek ?? "");
    setNextPlan(item.nextWeekPlan ?? "");
    setIsHighlight(item.isHighlight);
    setHighlightReason(item.highlightReason ?? "");
  }, [item]);

  const isDirty =
    progressLast !== (item.progressFromLastWeek ?? "") ||
    statusCurr !== (item.statusThisWeek ?? "") ||
    nextPlan !== (item.nextWeekPlan ?? "") ||
    isHighlight !== item.isHighlight ||
    (isHighlight && highlightReason !== (item.highlightReason ?? ""));

  async function handleSaveRow() {
    setSaving(true);
    try {
      const res = await fetch(
        `/api/weekly-reports/${reportId}/items/${item.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            progressFromLastWeek: progressLast.trim() || null,
            statusThisWeek: statusCurr.trim() || null,
            nextWeekPlan: nextPlan.trim() || null,
            isHighlight,
            highlightReason: isHighlight
              ? highlightReason.trim() || null
              : null,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Save failed",
          description: data.error ?? "Unable to update weekly item.",
        });
        return;
      }
      onItemSaved({
        ...data.item,
        dailyActivity: data.item.dailyActivity
          ? {
              ...data.item.dailyActivity,
              activityDate:
                typeof data.item.dailyActivity.activityDate === "string"
                  ? data.item.dailyActivity.activityDate
                  : new Date(
                      data.item.dailyActivity.activityDate
                    ).toISOString(),
            }
          : null,
      });
      toast({
        variant: "success",
        title: "Rollup item saved",
      });
    } catch {
      toast({
        variant: "error",
        title: "Network error",
        description: "Could not reach the server.",
      });
    } finally {
      setSaving(false);
    }
  }

  const act = item.dailyActivity;
  const isApprovedReport = reportStatus === "APPROVED";

  return (
    <article
      className={`rounded-xl border p-5 space-y-4 ${
        isHighlight
          ? "border-amber-300 bg-white"
          : isNewlyAdded && !isApprovedReport
            ? "border-sky-300 bg-sky-50/20"
            : "border-slate-200 bg-white"
      }`}
    >
      {/* Top source activity header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {isNewlyAdded && (
              <NewlyAddedItemBadge
                round={item.addedInRound}
                isApproved={isApprovedReport}
              />
            )}
            {item.application ? (
              <span
                title={
                  act?.project
                    ? `${item.application.name} — ${act.project.name}`
                    : item.application.name
                }
                className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono text-xs font-semibold text-teal-900"
              >
                {item.application.code}
                {act?.project ? ` · ${act.project.code}` : ""}
              </span>
            ) : (
              <Badge variant="neutral" size="sm">
                Team-wide / General
              </Badge>
            )}
            {act && <ActivityCategoryBadge category={act.category} />}
            {act?.ticketRef && (
              <Badge variant="neutral" size="sm" className="font-mono">
                {act.ticketRef}
              </Badge>
            )}
            {act?.isSelfApproved && (
              <Badge variant="warning" size="sm">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                <span>Self-Approved</span>
              </Badge>
            )}
            {isHighlight && <HighlightBadge />}
          </div>

          <h4 className="text-sm font-semibold text-slate-900">
            {act ? act.title : "Rollup Entry"}
          </h4>

          {act && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="font-mono tabular-nums">
                {act.activityDate.slice(0, 10)}
              </span>
              <span className="font-mono font-semibold text-teal-800 tabular-nums">
                {act.progressPct}%
              </span>
              <span>
                PICs:{" "}
                <strong className="font-medium text-slate-700">
                  {act.pics.map((p) => p.user.displayName).join(", ")}
                </strong>
              </span>
            </div>
          )}
        </div>

        {canEdit && (
          <div className="flex items-center gap-3 shrink-0">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isHighlight}
                onChange={(e) => setIsHighlight(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-amber-600"
              />
              <span>Flag Highlight / Critical</span>
            </label>

            <Button
              variant={isDirty ? "primary" : "secondary"}
              size="sm"
              disabled={!isDirty}
              loading={saving}
              onClick={handleSaveRow}
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save Item</span>
            </Button>
          </div>
        )}
      </div>

      {/* Narrative Columns */}
      {canEdit ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Progress From Last Week
              </label>
              <textarea
                rows={3}
                disabled={saving}
                value={progressLast}
                onChange={(e) => setProgressLast(e.target.value)}
                placeholder="Baseline or carry-over from previous week..."
                className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Status This Week
              </label>
              <textarea
                rows={3}
                disabled={saving}
                value={statusCurr}
                onChange={(e) => setStatusCurr(e.target.value)}
                placeholder="Accomplishments and operational status this week..."
                className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Next Week Plan
              </label>
              <textarea
                rows={3}
                disabled={saving}
                value={nextPlan}
                onChange={(e) => setNextPlan(e.target.value)}
                placeholder="Target actions for next week..."
                className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 focus:border-teal-700"
              />
            </div>
          </div>

          {isHighlight && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
              <label className="block text-xs font-semibold text-amber-950">
                Highlight / Escalation Reason (visible on Pak Suhendra&apos;s
                Highlights feed)
              </label>
              <input
                type="text"
                disabled={saving}
                value={highlightReason}
                onChange={(e) => setHighlightReason(e.target.value)}
                placeholder="Why does this require Department Head visibility or risk tracking?"
                className="mt-1.5 block h-8 w-full rounded-lg border border-amber-300 bg-white px-2.5 text-xs text-slate-900 focus:border-amber-600"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-4 text-xs lg:grid-cols-3">
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <p className="font-semibold text-slate-700">
                Progress From Last Week
              </p>
              <p className="mt-1 text-slate-600 whitespace-pre-wrap leading-relaxed">
                {item.progressFromLastWeek || "—"}
              </p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <p className="font-semibold text-slate-700">Status This Week</p>
              <p className="mt-1 text-slate-800 whitespace-pre-wrap leading-relaxed">
                {item.statusThisWeek || "—"}
              </p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <p className="font-semibold text-slate-700">Next Week Plan</p>
              <p className="mt-1 text-slate-600 whitespace-pre-wrap leading-relaxed">
                {item.nextWeekPlan || "—"}
              </p>
            </div>
          </div>

          {item.isHighlight && item.highlightReason && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
              <span className="font-semibold">Highlight reason:</span>{" "}
              {item.highlightReason}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export function WeeklyRollupTable({
  reportId,
  items,
  canEdit,
  activeNewRound = null,
  reportStatus,
  onItemSaved,
}: {
  reportId: string;
  items: RollupItemData[];
  canEdit: boolean;
  activeNewRound?: number | null;
  reportStatus?: WeeklyReportStatus;
  onItemSaved: (updated: RollupItemData) => void;
}) {
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <RollupRow
          key={item.id}
          reportId={reportId}
          item={item}
          canEdit={canEdit}
          isNewlyAdded={
            activeNewRound !== null && item.addedInRound === activeNewRound
          }
          reportStatus={reportStatus}
          onItemSaved={onItemSaved}
        />
      ))}
    </div>
  );
}
