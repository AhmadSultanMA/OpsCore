"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, AlertTriangle, FileText, Info, MessageSquareWarning } from "lucide-react";
import type { ActivityCategory, Role } from "@prisma/client";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { MultiPicSelect } from "./MultiPicSelect";
import type {
  ActivityAppOption,
  ActivityMemberOption,
  ActivityProjectOption,
  ActivityRecord,
  ActivitySquadOption,
} from "./StatusBadge";

function todayWibDate(): string {
  const now = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return now.toISOString().slice(0, 10);
}

const KETERANGAN_TEMPLATE = "Issue: \nRCA: \nStatus: ";

export interface ActivityFormModalProps {
  open: boolean;
  userRole: Role;
  currentUserId: string;
  userSquadId: string | null;
  activity: ActivityRecord | null;
  squads: ActivitySquadOption[];
  apps: ActivityAppOption[];
  projects?: ActivityProjectOption[];
  members: ActivityMemberOption[];
  onClose: () => void;
  onSaved: (
    activity: ActivityRecord,
    isNew: boolean,
    resetFromApproved: boolean,
    resubmitted: boolean
  ) => void;
}

export function ActivityFormModal({
  open,
  userRole,
  currentUserId,
  userSquadId,
  activity,
  squads,
  apps,
  projects = [],
  members,
  onClose,
  onSaved,
}: ActivityFormModalProps) {
  const isEdit = Boolean(activity);
  const isAdmin = userRole === "ADMIN";

  const [squadId, setSquadId] = useState("");
  const [activityDate, setActivityDate] = useState(todayWibDate());
  const [applicationId, setApplicationId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [category, setCategory] = useState<ActivityCategory>("BAU");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [ticketRef, setTicketRef] = useState("");
  const [keyUpdate, setKeyUpdate] = useState("");
  const [nextWeekPlan, setNextWeekPlan] = useState("");
  const [progressPct, setProgressPct] = useState(50);
  const [picIds, setPicIds] = useState<string[]>([]);
  const [resubmissionNote, setResubmissionNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<
    "DRAFT" | "SUBMITTED" | "SAVE" | "RESUBMIT" | null
  >(null);

  const isRevisionRequested = isEdit && activity?.status === "REVISION_REQUESTED";

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSubmitting(null);

    if (activity) {
      setSquadId(activity.squadId);
      setActivityDate(activity.activityDate.slice(0, 10));
      setApplicationId(activity.applicationId ?? "");
      setProjectId(activity.projectId ?? "");
      setCategory(activity.category);
      setTitle(activity.title);
      setDescription(activity.description);
      setTicketRef(activity.ticketRef ?? "");
      setKeyUpdate(activity.keyUpdate ?? "");
      setNextWeekPlan(activity.nextWeekPlan ?? "");
      setProgressPct(activity.progressPct);
      const activeSquadIds = new Set(
        members.filter((m) => m.squadId === activity.squadId).map((m) => m.id)
      );
      const filteredPics = activity.pics
        .map((p) => p.userId)
        .filter((uid) => activeSquadIds.size === 0 || activeSquadIds.has(uid));
      setPicIds(filteredPics);
      setResubmissionNote(activity.resubmissionNote ?? "");
    } else {
      const initialSquad = isAdmin ? squads[0]?.id ?? "" : userSquadId ?? "";
      setSquadId(initialSquad);
      setActivityDate(todayWibDate());
      setApplicationId("");
      setProjectId("");
      setCategory("BAU");
      setTitle("");
      setDescription("");
      setTicketRef("");
      setKeyUpdate("");
      setNextWeekPlan("");
      setProgressPct(50);
      setPicIds(isAdmin ? [] : [currentUserId]);
      setResubmissionNote("");
    }
  }, [open, activity, isAdmin, squads, userSquadId, currentUserId, members]);

  const scopedApps = useMemo(
    () => apps.filter((a) => a.squadId === squadId),
    [apps, squadId]
  );

  const scopedProjects = useMemo(
    () =>
      applicationId
        ? projects.filter((p) => p.applicationId === applicationId)
        : [],
    [projects, applicationId]
  );

  const scopedMembers = useMemo(
    () => members.filter((m) => m.squadId === squadId),
    [members, squadId]
  );

  function insertTemplate() {
    setDescription((prev) =>
      prev.trim() ? `${prev.trim()}\n\n${KETERANGAN_TEMPLATE}` : KETERANGAN_TEMPLATE
    );
  }

  async function submitActivity(
    mode: "DRAFT" | "SUBMITTED" | "SAVE" | "RESUBMIT"
  ) {
    setError(null);

    if (!title.trim()) {
      setError("Activity title is required.");
      return;
    }
    if (!description.trim()) {
      setError("Keterangan / description is required.");
      return;
    }
    if (picIds.length === 0) {
      setError("Select at least one PIC for this activity.");
      return;
    }
    const pctInt = Math.round(Number(progressPct));
    if (!Number.isInteger(pctInt) || pctInt < 0 || pctInt > 100) {
      setError("Progress must be an integer between 0 and 100.");
      return;
    }

    setSubmitting(mode);
    try {
      const endpoint = isEdit
        ? `/api/activities/${activity!.id}`
        : "/api/activities";
      const method = isEdit ? "PATCH" : "POST";

      const payload = isEdit
        ? {
            version: activity!.version,
            applicationId: applicationId || null,
            projectId: applicationId ? projectId || null : null,
            activityDate,
            category,
            title: title.trim(),
            description: description.trim(),
            ticketRef: ticketRef.trim() || null,
            keyUpdate: keyUpdate.trim() || null,
            nextWeekPlan: nextWeekPlan.trim() || null,
            progressPct: pctInt,
            picIds,
            ...(mode === "RESUBMIT" ? { resubmit: true } : {}),
            ...(isRevisionRequested || activity?.status === "APPROVED"
              ? { resubmissionNote: resubmissionNote.trim() || null }
              : {}),
          }
        : {
            ...(isAdmin ? { squadId } : {}),
            applicationId: applicationId || null,
            projectId: applicationId ? projectId || null : null,
            activityDate,
            category,
            title: title.trim(),
            description: description.trim(),
            ticketRef: ticketRef.trim() || null,
            keyUpdate: keyUpdate.trim() || null,
            nextWeekPlan: nextWeekPlan.trim() || null,
            progressPct: pctInt,
            picIds,
            status: mode === "SUBMITTED" ? "SUBMITTED" : "DRAFT",
          };

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to save activity.");
        return;
      }

      onSaved(
        data.activity,
        !isEdit,
        Boolean(data.resetFromApproved),
        Boolean(data.resubmitted)
      );
      onClose();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(null);
    }
  }

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    submitActivity(
      isRevisionRequested ? "RESUBMIT" : isEdit ? "SAVE" : "DRAFT"
    );
  }

  return (
    <Modal
      open={open}
      onClose={() => !submitting && onClose()}
      title={
        isRevisionRequested
          ? "Revise & Resubmit Activity"
          : isEdit
            ? "Edit Daily Activity"
            : "Log Daily Activity"
      }
      description="All team members can view logged activities. Dates and ISO weeks are anchored to Asia/Jakarta (WIB)."
      size="lg"
    >
      <form onSubmit={handleFormSubmit} className="space-y-4" noValidate>
        {isRevisionRequested && activity?.reviewComment && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-950"
          >
            <MessageSquareWarning
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">TL Feedback</p>
              <p className="mt-0.5 text-xs text-amber-900">
                {activity.reviewComment}
              </p>
            </div>
          </div>
        )}

        {isEdit && activity?.status === "APPROVED" && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-950"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <span>
              Saving changes will reset status to Submitted for re-approval.
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
        )}

        {isAdmin && !isEdit && (
          <div>
            <label
              htmlFor="act-squad"
              className="block text-xs font-medium text-slate-700"
            >
              Team
            </label>
            <select
              id="act-squad"
              disabled={Boolean(submitting)}
              value={squadId}
              onChange={(e) => {
                setSquadId(e.target.value);
                setApplicationId("");
                setProjectId("");
                setPicIds([]);
              }}
              className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700"
            >
              {squads.map((sq) => (
                <option key={sq.id} value={sq.id}>
                  {sq.code} — {sq.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label
            htmlFor="act-title"
            className="block text-sm font-bold text-slate-900"
          >
            Activity Title
          </label>
          <input
            id="act-title"
            type="text"
            autoFocus
            disabled={Boolean(submitting)}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Concise summary of the task or operational action"
            className="mt-1.5 block h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base font-semibold text-slate-900 placeholder:text-sm placeholder:font-normal placeholder:text-slate-400 focus:border-teal-700"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="act-date"
              className="block text-xs font-semibold text-slate-900"
            >
              Activity Date (WIB)
            </label>
            <input
              id="act-date"
              type="date"
              disabled={Boolean(submitting)}
              value={activityDate}
              onChange={(e) => setActivityDate(e.target.value)}
              className="mt-1 block h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-teal-700"
            />
          </div>

          <div>
            <label
              htmlFor="act-category"
              className="block text-xs font-semibold text-slate-900"
            >
              Category
            </label>
            <select
              id="act-category"
              disabled={Boolean(submitting)}
              value={category}
              onChange={(e) => setCategory(e.target.value as ActivityCategory)}
              className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700"
            >
              <option value="PROJECT">Project</option>
              <option value="BAU">BAU</option>
              <option value="PROD_ISSUE">Prod Issue</option>
              <option value="CHANGE">Change</option>
              <option value="IMPROVEMENT">Improvement</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="act-progress"
              className="block text-xs font-semibold text-slate-900"
            >
              Progress (0–100%)
            </label>
            <div className="relative mt-1">
              <input
                id="act-progress"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                disabled={Boolean(submitting)}
                value={progressPct}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n)) {
                    setProgressPct(Math.max(0, Math.min(100, Math.round(n))));
                  }
                }}
                className="block h-9 w-full rounded-lg border border-slate-300 bg-white pl-3 pr-8 font-mono text-sm text-slate-900 tabular-nums focus:border-teal-700"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs font-medium text-slate-500"
              >
                %
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="act-app"
              className="block text-xs font-semibold text-slate-900"
            >
              Application
            </label>
            <select
              id="act-app"
              disabled={Boolean(submitting)}
              value={applicationId}
              onChange={(e) => {
                setApplicationId(e.target.value);
                setProjectId("");
              }}
              className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700"
            >
              <option value="">Team-wide / General</option>
              {scopedApps.map((app) => (
                <option key={app.id} value={app.id}>
                  {app.code} — {app.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="act-project"
              className="block text-xs font-semibold text-slate-800"
            >
              Project / Phase{" "}
              <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <select
              id="act-project"
              disabled={Boolean(submitting) || !applicationId}
              value={applicationId ? projectId : ""}
              onChange={(e) => setProjectId(e.target.value)}
              className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 disabled:bg-slate-50 disabled:text-slate-400"
            >
              <option value="">General / Non-Project</option>
              {scopedProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="act-ticket"
              className="block text-xs font-semibold text-slate-800"
            >
              Ticket Ref{" "}
              <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="act-ticket"
              type="text"
              disabled={Boolean(submitting)}
              value={ticketRef}
              onChange={(e) => setTicketRef(e.target.value)}
              placeholder="PIR- / CRQ- / INC-"
              className="mt-1 block h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
            />
          </div>
        </div>

        <MultiPicSelect
          members={scopedMembers}
          selectedIds={picIds}
          onChange={setPicIds}
          disabled={Boolean(submitting)}
        />

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="act-description"
              className="block text-xs font-semibold text-slate-900"
            >
              Keterangan / Details
            </label>
            <button
              type="button"
              disabled={Boolean(submitting)}
              onClick={insertTemplate}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-teal-700 hover:bg-teal-50 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Insert Issue / RCA / Status template</span>
            </button>
          </div>
          <textarea
            id="act-description"
            rows={4}
            disabled={Boolean(submitting)}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Operational context, execution notes, or Issue / RCA / Status..."
            className="mt-1 block w-full rounded-lg border border-slate-300 p-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="act-key-update"
              className="block text-xs font-semibold text-slate-800"
            >
              Key Update{" "}
              <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <textarea
              id="act-key-update"
              rows={2}
              disabled={Boolean(submitting)}
              value={keyUpdate}
              onChange={(e) => setKeyUpdate(e.target.value)}
              placeholder="Headline outcome for weekly rollup"
              className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
            />
          </div>

          <div>
            <label
              htmlFor="act-next-plan"
              className="block text-xs font-semibold text-slate-800"
            >
              Next Week Plan{" "}
              <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <textarea
              id="act-next-plan"
              rows={2}
              disabled={Boolean(submitting)}
              value={nextWeekPlan}
              onChange={(e) => setNextWeekPlan(e.target.value)}
              placeholder="Planned follow-up actions"
              className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
            />
          </div>
        </div>

        {(isRevisionRequested || (isEdit && activity?.status === "APPROVED")) && (
          <div>
            <label
              htmlFor="act-resubmission-note"
              className="block text-xs font-semibold text-slate-800"
            >
              What did you revise?{" "}
              <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="act-resubmission-note"
              type="text"
              disabled={Boolean(submitting)}
              value={resubmissionNote}
              onChange={(e) => setResubmissionNote(e.target.value)}
              placeholder="Summarize what you updated for your TL's re-approval"
              className="mt-1 block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
            />
          </div>
        )}

        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <Info className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
          <span>
            Highlight / Critical flags are set only by the TL inside Weekly
            Reports.
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={Boolean(submitting)}
          >
            Cancel
          </Button>
          {isRevisionRequested ? (
            <>
              <Button
                type="button"
                variant="secondary"
                loading={submitting === "SAVE"}
                disabled={submitting === "RESUBMIT"}
                onClick={() => submitActivity("SAVE")}
              >
                Save Changes Only
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={submitting === "RESUBMIT"}
                disabled={submitting === "SAVE"}
              >
                Save &amp; Resubmit for Approval
              </Button>
            </>
          ) : isEdit ? (
            <Button
              type="submit"
              variant="primary"
              loading={submitting === "SAVE"}
            >
              Save Changes
            </Button>
          ) : (
            <>
              <Button
                type="submit"
                variant="secondary"
                loading={submitting === "DRAFT"}
                disabled={submitting === "SUBMITTED"}
              >
                Save as Draft
              </Button>
              <Button
                type="button"
                variant="primary"
                loading={submitting === "SUBMITTED"}
                disabled={submitting === "DRAFT"}
                onClick={() => submitActivity("SUBMITTED")}
              >
                Save &amp; Submit
              </Button>
            </>
          )}
        </div>
      </form>
    </Modal>
  );
}
