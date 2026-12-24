"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Archive, ShieldCheck, X } from "lucide-react";
import type { Role } from "@prisma/client";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export interface SquadMemberOption {
  id: string;
  username: string;
  displayName: string;
  role: Role;
}

export interface AccessDrawerProps {
  open: boolean;
  appId: string;
  appCode: string;
  appVersion: number;
  isArchived: boolean;
  ownerTeamLead: { id: string; username: string; displayName: string };
  currentSme1Id: string | null;
  currentSme2Id: string | null;
  currentEditorUserIds: string[];
  squadMembers: SquadMemberOption[];
  onClose: () => void;
  onUpdated: (payload: {
    version: number;
    sme1: SquadMemberOption | null;
    sme2: SquadMemberOption | null;
    editors: Array<{
      id: string;
      userId: string;
      user: SquadMemberOption;
    }>;
  }) => void;
  onArchived: () => void;
}

export function AccessDrawer({
  open,
  appId,
  appCode,
  appVersion,
  isArchived,
  ownerTeamLead,
  currentSme1Id,
  currentSme2Id,
  currentEditorUserIds,
  squadMembers,
  onClose,
  onUpdated,
  onArchived,
}: AccessDrawerProps) {
  const [sme1Id, setSme1Id] = useState<string>(currentSme1Id ?? "");
  const [sme2Id, setSme2Id] = useState<string>(currentSme2Id ?? "");
  const [editorIds, setEditorIds] = useState<string[]>(currentEditorUserIds);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const activeIds = new Set(squadMembers.map((m) => m.id));
    setSme1Id(currentSme1Id && activeIds.has(currentSme1Id) ? currentSme1Id : "");
    setSme2Id(currentSme2Id && activeIds.has(currentSme2Id) ? currentSme2Id : "");
    setEditorIds(currentEditorUserIds.filter((id) => activeIds.has(id)));
    setError(null);
    setConfirmArchive(false);
  }, [open, currentSme1Id, currentSme2Id, currentEditorUserIds, squadMembers]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving && !archiving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, saving, archiving, onClose]);

  if (!open) return null;

  function toggleEditor(userId: string) {
    setEditorIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  }

  async function handleSave() {
    setError(null);
    if (sme1Id && sme2Id && sme1Id === sme2Id) {
      setError("SME 1 and SME 2 must be different squad members.");
      return;
    }

    setSaving(true);
    try {
      const smeChanged =
        (sme1Id || null) !== currentSme1Id || (sme2Id || null) !== currentSme2Id;

      let nextVersion = appVersion;
      let nextSme1: SquadMemberOption | null =
        squadMembers.find((m) => m.id === sme1Id) ?? null;
      let nextSme2: SquadMemberOption | null =
        squadMembers.find((m) => m.id === sme2Id) ?? null;

      if (smeChanged) {
        const patchRes = await fetch(`/api/apps/${appId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            version: appVersion,
            sme1Id: sme1Id || null,
            sme2Id: sme2Id || null,
          }),
        });
        const patchData = await patchRes.json().catch(() => ({}));
        if (!patchRes.ok) {
          setError(
            patchData.error ?? "Failed to update SME assignments."
          );
          return;
        }
        nextVersion = patchData.app.version;
        nextSme1 = patchData.app.sme1 ?? null;
        nextSme2 = patchData.app.sme2 ?? null;
      }

      const editorsRes = await fetch(`/api/apps/${appId}/editors`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userIds: editorIds }),
      });
      const editorsData = await editorsRes.json().catch(() => ({}));
      if (!editorsRes.ok) {
        setError(
          editorsData.error ?? "Failed to update delegated editors."
        );
        return;
      }

      onUpdated({
        version: nextVersion,
        sme1: nextSme1,
        sme2: nextSme2,
        editors: editorsData.editors ?? [],
      });
      onClose();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive() {
    setArchiving(true);
    setError(null);
    try {
      const res = await fetch(`/api/apps/${appId}/archive`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to archive application.");
        return;
      }
      onArchived();
      onClose();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setArchiving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45"
      role="dialog"
      aria-modal="true"
      aria-label={`Manage access for ${appCode}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving && !archiving) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)]">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Manage Dossier Access
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              <span className="font-mono font-semibold text-slate-800">
                {appCode}
              </span>{" "}
              · All squad members retain read access automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close access drawer"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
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

          {/* Owner Team Lead */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">
                Team Lead Owner
              </span>
              <Badge variant="info" size="sm">
                Full Control
              </Badge>
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {ownerTeamLead.displayName}{" "}
              <span className="font-mono text-xs font-normal text-slate-500">
                (@{ownerTeamLead.username})
              </span>
            </p>
          </div>

          {/* SME 1 & SME 2 */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Primary SMEs (Equal Edit Rights)
            </h3>

            <div>
              <label
                htmlFor="drawer-sme1"
                className="block text-sm font-medium text-slate-800"
              >
                SME 1
              </label>
              <select
                id="drawer-sme1"
                disabled={saving}
                value={sme1Id}
                onChange={(e) => setSme1Id(e.target.value)}
                className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700"
              >
                <option value="">Unassigned</option>
                {squadMembers.map((m) => (
                  <option key={m.id} value={m.id} disabled={m.id === sme2Id}>
                    {m.displayName} (@{m.username}) — {m.role.replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="drawer-sme2"
                className="block text-sm font-medium text-slate-800"
              >
                SME 2
              </label>
              <select
                id="drawer-sme2"
                disabled={saving}
                value={sme2Id}
                onChange={(e) => setSme2Id(e.target.value)}
                className="mt-1 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700"
              >
                <option value="">Unassigned</option>
                {squadMembers.map((m) => (
                  <option key={m.id} value={m.id} disabled={m.id === sme1Id}>
                    {m.displayName} (@{m.username}) — {m.role.replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Extra Delegated Editors */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Additional Squad Editors
            </h3>
            <p className="text-xs text-slate-500">
              Grant dossier editing rights to other active members of this squad.
            </p>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {squadMembers.map((member) => {
                const isAlreadyCovered =
                  member.role === "TEAM_LEAD" ||
                  member.id === sme1Id ||
                  member.id === sme2Id;
                const checked = editorIds.includes(member.id);

                return (
                  <label
                    key={member.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm cursor-pointer hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        disabled={saving}
                        checked={checked}
                        onChange={() => toggleEditor(member.id)}
                        className="h-4 w-4 rounded border-slate-300 accent-teal-700"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">
                          {member.displayName}
                        </p>
                        <p className="truncate font-mono text-xs text-slate-500">
                          @{member.username}
                        </p>
                      </div>
                    </div>
                    {isAlreadyCovered && (
                      <Badge variant="neutral" size="sm">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {member.role === "TEAM_LEAD"
                            ? "TL"
                            : member.id === sme1Id
                              ? "SME 1"
                              : "SME 2"}
                        </span>
                      </Badge>
                    )}
                  </label>
                );
              })}
            </div>
          </div>

          {/* Archive section */}
          {!isArchived && (
            <div className="border-t border-slate-200 pt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Lifecycle
              </h3>
              {!confirmArchive ? (
                <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3">
                  <div className="text-xs text-slate-600">
                    Soft-archive hides this app from default lists while keeping
                    activity history intact.
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirmArchive(true)}
                    className="shrink-0 text-rose-700 border-rose-200 hover:bg-rose-50"
                  >
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    Archive
                  </Button>
                </div>
              ) : (
                <div className="mt-2 space-y-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
                  <p className="font-medium">
                    Confirm archiving <span className="font-mono">{appCode}</span>?
                  </p>
                  <p className="text-rose-800">
                    Past daily activities and weekly reports linked to this
                    application will remain preserved.
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="danger"
                      size="sm"
                      loading={archiving}
                      onClick={handleArchive}
                    >
                      Confirm Archive
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={archiving}
                      onClick={() => setConfirmArchive(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" loading={saving} onClick={handleSave}>
            Save Access
          </Button>
        </div>
      </div>
    </div>
  );
}
