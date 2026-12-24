"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, MessageSquareWarning } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { WeeklyUpdatedBadge } from "./HighlightBadge";

export interface ReviewActionBarProps {
  reportId: string;
  weekKey: string;
  squadCode: string;
  submissionCount?: number;
  newItemsCount?: number;
  updateNote?: string | null;
  onReviewed: (updatedReport: unknown) => void;
}

export function ReviewActionBar({
  reportId,
  weekKey,
  squadCode,
  submissionCount = 1,
  newItemsCount = 0,
  updateNote = null,
  onReviewed,
}: ReviewActionBarProps) {
  const { toast } = useToast();
  const [approveOpen, setApproveOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submitDecision(mode: "approve" | "request-revision") {
    setError(null);
    if (mode === "request-revision" && !comment.trim()) {
      setError("A review comment is required when returning a report.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/weekly-reports/${reportId}/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewComment: comment.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to submit review decision.");
        return;
      }

      onReviewed(data.report);
      toast({
        variant: mode === "approve" ? "success" : "info",
        title:
          mode === "approve"
            ? "Weekly report approved"
            : "Returned for revision",
        description: `${squadCode} · ${weekKey}`,
      });
      setApproveOpen(false);
      setReturnOpen(false);
      setComment("");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div
        className={`rounded-xl border px-4 py-3.5 space-y-2.5 ${
          submissionCount > 1
            ? "border-sky-300 bg-sky-50/70"
            : "border-teal-200 bg-teal-50/70"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-semibold ${
                  submissionCount > 1 ? "text-sky-950" : "text-teal-950"
                }`}
              >
                Department Head Review
              </span>
              {submissionCount > 1 && (
                <WeeklyUpdatedBadge
                  submissionCount={submissionCount}
                  newItemsCount={newItemsCount}
                  status="SUBMITTED"
                />
              )}
            </div>
            <p
              className={
                submissionCount > 1 ? "text-sky-900 text-xs sm:text-sm" : "text-teal-800 text-xs sm:text-sm"
              }
            >
              {submissionCount > 1 ? (
                <>
                  This weekly report was <strong>updated and resubmitted</strong>{" "}
                  by <span className="font-mono font-semibold">{squadCode}</span>
                  {newItemsCount > 0 ? (
                    <>
                      {" "}
                      with{" "}
                      <strong>
                        {newItemsCount} newly added{" "}
                        {newItemsCount === 1 ? "activity" : "activities"}
                      </strong>{" "}
                      marked below
                    </>
                  ) : null}
                  {" "}and requires your re-approval.
                </>
              ) : (
                <>
                  This weekly report has been submitted by{" "}
                  <span className="font-mono font-medium">{squadCode}</span> and
                  is awaiting your sign-off.
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setComment("");
                setError(null);
                setReturnOpen(true);
              }}
            >
              <MessageSquareWarning
                className="h-3.5 w-3.5 text-amber-700"
                aria-hidden="true"
              />
              <span>Return for Revision</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setComment("");
                setError(null);
                setApproveOpen(true);
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {submissionCount > 1
                  ? "Approve Updated Report"
                  : "Approve Weekly Report"}
              </span>
            </Button>
          </div>
        </div>

        {submissionCount > 1 && updateNote && (
          <div className="rounded-lg border border-sky-200 bg-white px-3 py-2 text-xs text-slate-800">
            <span className="font-semibold text-sky-950">
              Team Lead update note:
            </span>{" "}
            {updateNote}
          </div>
        )}
      </div>

      {/* Approve Modal */}
      <Modal
        open={approveOpen}
        onClose={() => !submitting && setApproveOpen(false)}
        title={`Approve ${squadCode} (${weekKey})?`}
        description="Once approved, linked daily activities for this week are locked from direct edits unless the weekly report is returned."
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={submitting}
              onClick={() => setApproveOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={submitting}
              onClick={() => submitDecision("approve")}
            >
              Confirm Approval
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}
          <div>
            <label
              htmlFor="approve-note"
              className="block text-xs font-medium text-slate-800"
            >
              Approval Note{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="approve-note"
              rows={2}
              disabled={submitting}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Optional note for the Squad Team Lead..."
              className="mt-1.5 block w-full rounded-lg border border-slate-300 p-2 text-sm text-slate-900 focus:border-teal-700"
            />
          </div>
        </div>
      </Modal>

      {/* Return Modal */}
      <Modal
        open={returnOpen}
        onClose={() => !submitting && setReturnOpen(false)}
        title={`Return ${squadCode} (${weekKey}) for Revision`}
        description="Provide clear guidance so the Squad Team Lead can update narratives or re-sync activities."
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={submitting}
              onClick={() => setReturnOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={submitting}
              onClick={() => submitDecision("request-revision")}
            >
              Return Report
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}
          <div>
            <label
              htmlFor="return-comment"
              className="block text-xs font-medium text-slate-800"
            >
              Revision Comment (required)
            </label>
            <textarea
              id="return-comment"
              rows={3}
              autoFocus
              disabled={submitting}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Explain what needs clarification or update..."
              className="mt-1.5 block w-full rounded-lg border border-slate-300 p-2 text-sm text-slate-900 focus:border-teal-700"
            />
          </div>
        </div>
      </Modal>
    </>
  );
}
