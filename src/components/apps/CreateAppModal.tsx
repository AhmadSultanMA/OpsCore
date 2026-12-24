"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, AlertTriangle, UserCheck } from "lucide-react";
import type { AppStatus, Criticality, Role } from "@prisma/client";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { AppListItem } from "./AppCard";

export interface SquadWithLeadOption {
  id: string;
  code: string;
  name: string;
  unitCode: string;
  teamLead: {
    id: string;
    username: string;
    displayName: string;
    isActive: boolean;
  } | null;
}

export interface CreateAppModalProps {
  open: boolean;
  userRole: Role;
  currentUser: {
    id: string;
    username: string;
    displayName: string;
  };
  squads: SquadWithLeadOption[];
  onClose: () => void;
  onCreated: (app: AppListItem) => void;
}

export function CreateAppModal({
  open,
  userRole,
  currentUser,
  squads,
  onClose,
  onCreated,
}: CreateAppModalProps) {
  const isTeamLead = userRole === "TEAM_LEAD";
  const [squadId, setSquadId] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [aliasesText, setAliasesText] = useState("");
  const [summary, setSummary] = useState("");
  const [criticality, setCriticality] = useState<Criticality>("MODERATE");
  const [status, setStatus] = useState<AppStatus>("ACTIVE");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCode("");
    setName("");
    setAliasesText("");
    setSummary("");
    setCriticality("MODERATE");
    setStatus("ACTIVE");
    setSquadId(squads[0]?.id ?? "");
  }, [open, squads]);

  const selectedSquad = useMemo(
    () => squads.find((s) => s.id === squadId) ?? null,
    [squads, squadId]
  );

  const hasActiveTeamLead = isTeamLead
    ? Boolean(selectedSquad)
    : Boolean(selectedSquad?.teamLead && selectedSquad.teamLead.isActive);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!squadId) {
      setError("Select a target squad.");
      return;
    }
    if (!hasActiveTeamLead) {
      setError("Selected squad has no active Team Lead assigned.");
      return;
    }
    if (!code.trim() || !name.trim()) {
      setError("Application code and name are required.");
      return;
    }

    const aliases = aliasesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      const res = await fetch("/api/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          squadId,
          code: code.trim().toUpperCase(),
          name: name.trim(),
          aliases,
          summary: summary.trim() || null,
          criticality,
          status,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to create application project.");
        return;
      }

      const raw = data.app;
      const item: AppListItem = {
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
        blockCount: Array.isArray(raw.dossierBlocks)
          ? raw.dossierBlocks.length
          : 0,
        projectCount: 0,
        activeProjectCount: 0,
        matchedProjects: [],
        squad: raw.squad,
        ownerTeamLead: raw.ownerTeamLead,
        sme1: raw.sme1 ?? null,
        sme2: raw.sme2 ?? null,
        extraEditorsCount: Array.isArray(raw.editors) ? raw.editors.length : 0,
        canEdit: Boolean(raw.canEdit),
        canManageAccess: Boolean(raw.canManageAccess),
      };

      onCreated(item);
      onClose();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New Application"
      description={
        isTeamLead
          ? "Create a new application directly in your team. You are automatically assigned as the TL owner."
          : "Assign the application to a team. The team's active TL becomes the application owner automatically."
      }
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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

        <div>
          <label
            htmlFor="app-squad"
            className="block text-sm font-medium text-slate-800"
          >
            {isTeamLead ? "Team" : "Target Team"}
          </label>
          {isTeamLead ? (
            <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900">
              {selectedSquad ? (
                <>
                  <span className="rounded border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono text-xs font-semibold text-teal-900">
                    {selectedSquad.code}
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    {selectedSquad.unitCode}
                  </span>
                  <span className="text-slate-700">— {selectedSquad.name}</span>
                </>
              ) : (
                <span className="text-slate-500">No active team assigned</span>
              )}
            </div>
          ) : (
            <select
              id="app-squad"
              disabled={submitting}
              value={squadId}
              onChange={(e) => setSquadId(e.target.value)}
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 disabled:bg-slate-50"
            >
              {squads.map((sq) => (
                <option key={sq.id} value={sq.id}>
                  {sq.code} ({sq.unitCode}) — {sq.name}
                </option>
              ))}
            </select>
          )}

          {selectedSquad && (
            <div
              className={`mt-2 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                hasActiveTeamLead
                  ? "border-teal-200 bg-teal-50 text-teal-900"
                  : "border-amber-300 bg-amber-50 text-amber-950"
              }`}
            >
              {hasActiveTeamLead ? (
                <>
                  <UserCheck
                    className="h-4 w-4 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>
                    {isTeamLead
                      ? "TL Owner: "
                      : "Auto-assigned TL Owner: "}
                    <strong className="font-semibold">
                      {isTeamLead
                        ? currentUser.displayName
                        : selectedSquad.teamLead!.displayName}
                    </strong>{" "}
                    <span className="font-mono text-teal-800">
                      (@
                      {isTeamLead
                        ? currentUser.username
                        : selectedSquad.teamLead!.username}
                      )
                    </span>
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle
                    className="h-4 w-4 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                  <span>
                    This team has no active TL. Assign a TL in Admin Users
                    first.
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="app-code"
              className="block text-sm font-medium text-slate-800"
            >
              Application Code
            </label>
            <input
              id="app-code"
              type="text"
              disabled={submitting}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. CORE-FX"
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm uppercase text-slate-900 placeholder:text-slate-400 focus:border-teal-700 disabled:bg-slate-50"
            />
          </div>

          <div>
            <label
              htmlFor="app-name"
              className="block text-sm font-medium text-slate-800"
            >
              Application Name
            </label>
            <input
              id="app-name"
              type="text"
              disabled={submitting}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Core FX Engine"
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 disabled:bg-slate-50"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="app-aliases"
            className="block text-sm font-medium text-slate-800"
          >
            Aliases{" "}
            <span className="font-normal text-slate-500">
              (optional, comma-separated)
            </span>
          </label>
          <input
            id="app-aliases"
            type="text"
            disabled={submitting}
            value={aliasesText}
            onChange={(e) => setAliasesText(e.target.value)}
            placeholder="e.g. FX Hub, Treasury FX"
            className="mt-1.5 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 disabled:bg-slate-50"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="app-criticality"
              className="block text-sm font-medium text-slate-800"
            >
              Criticality
            </label>
            <select
              id="app-criticality"
              disabled={submitting}
              value={criticality}
              onChange={(e) => setCriticality(e.target.value as Criticality)}
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 disabled:bg-slate-50"
            >
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MODERATE">Moderate</option>
              <option value="LOW">Low</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="app-status"
              className="block text-sm font-medium text-slate-800"
            >
              Initial Status
            </label>
            <select
              id="app-status"
              disabled={submitting}
              value={status}
              onChange={(e) => setStatus(e.target.value as AppStatus)}
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 disabled:bg-slate-50"
            >
              <option value="ACTIVE">Active</option>
              <option value="PLANNED">Planned</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="DEPRECATED">Deprecated</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="app-summary"
            className="block text-sm font-medium text-slate-800"
          >
            Operational Summary{" "}
            <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea
            id="app-summary"
            rows={3}
            disabled={submitting}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Brief description of what this system handles..."
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 disabled:bg-slate-50"
          />
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            disabled={!hasActiveTeamLead}
          >
            Create Application
          </Button>
        </div>
      </form>
    </Modal>
  );
}
