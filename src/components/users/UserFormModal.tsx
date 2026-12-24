"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import type { Role } from "@prisma/client";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { SquadOption, UserRecord } from "./UserTable";

export interface UserFormModalProps {
  open: boolean;
  mode: "admin" | "team_lead";
  user: UserRecord | null;
  squads: SquadOption[];
  ownSquad?: SquadOption | null;
  onClose: () => void;
  onSaved: (saved: UserRecord, isNew: boolean) => void;
}

export function UserFormModal({
  open,
  mode,
  user,
  squads,
  ownSquad,
  onClose,
  onSaved,
}: UserFormModalProps) {
  const isEdit = Boolean(user);

  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("OFFICER");
  const [squadId, setSquadId] = useState<string>("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPassword("");
    setShowPassword(false);

    if (user) {
      setUsername(user.username);
      setDisplayName(user.displayName);
      setEmail(user.email ?? "");
      setRole(user.role);
      setSquadId(user.squadId ?? "");
    } else {
      setUsername("");
      setDisplayName("");
      setEmail("");
      setRole("OFFICER");
      setSquadId(
        mode === "team_lead" ? ownSquad?.id ?? "" : squads[0]?.id ?? ""
      );
    }
  }, [open, user, mode, squads, ownSquad]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const effectiveRole: Role = mode === "team_lead" ? "OFFICER" : role;
    const effectiveSquadId =
      effectiveRole === "ADMIN"
        ? null
        : mode === "team_lead"
          ? ownSquad?.id ?? null
          : squadId || null;

    if (!displayName.trim()) {
      setError("Display name is required.");
      return;
    }

    if (!isEdit) {
      if (!username.trim()) {
        setError("Username is required.");
        return;
      }
      if (password.length < 8) {
        setError("Temporary password must be at least 8 characters.");
        return;
      }
    }

    if (effectiveRole !== "ADMIN" && !effectiveSquadId) {
      setError("Please select a squad for this account.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isEdit ? `/api/users/${user!.id}` : "/api/users";
      const method = isEdit ? "PATCH" : "POST";

      const body = isEdit
        ? {
            displayName: displayName.trim(),
            email: email.trim() ? email.trim() : null,
            ...(mode === "admin"
              ? { role: effectiveRole, squadId: effectiveSquadId }
              : {}),
          }
        : {
            username: username.trim().toLowerCase(),
            displayName: displayName.trim(),
            email: email.trim() ? email.trim() : null,
            password,
            role: effectiveRole,
            squadId: effectiveSquadId,
          };

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to save user account.");
        return;
      }

      onSaved(data.user, !isEdit);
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
      title={
        isEdit
          ? `Edit ${user!.displayName}`
          : mode === "team_lead"
            ? "Add Squad Officer"
            : "Create User Account"
      }
      description={
        isEdit
          ? `Update profile details${mode === "admin" ? ", role, or squad assignment" : " for this squad officer"}.`
          : mode === "team_lead"
            ? "New officer accounts are scoped to your squad and must change their password on first sign-in."
            : "New accounts are created with a temporary password that must be changed on first sign-in."
      }
      size="md"
    >
      <form id="user-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="user-username"
              className="block text-sm font-medium text-slate-800"
            >
              Username
            </label>
            <input
              id="user-username"
              type="text"
              disabled={isEdit || submitting}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. budi.santoso"
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-teal-700 disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>

          <div>
            <label
              htmlFor="user-displayName"
              className="block text-sm font-medium text-slate-800"
            >
              Display Name
            </label>
            <input
              id="user-displayName"
              type="text"
              disabled={submitting}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Budi Santoso"
              className="mt-1.5 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 disabled:bg-slate-50"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="user-email"
            className="block text-sm font-medium text-slate-800"
          >
            Email <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id="user-email"
            type="email"
            disabled={submitting}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.internal"
            className="mt-1.5 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 disabled:bg-slate-50"
          />
        </div>

        {mode === "admin" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="user-role"
                className="block text-sm font-medium text-slate-800"
              >
                Role
              </label>
              <select
                id="user-role"
                disabled={submitting}
                value={role}
                onChange={(e) => {
                  const next = e.target.value as Role;
                  setRole(next);
                  if (next === "ADMIN") {
                    setSquadId("");
                  } else if (!squadId && squads[0]) {
                    setSquadId(squads[0].id);
                  }
                }}
                className="mt-1.5 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 disabled:bg-slate-50"
              >
                <option value="OFFICER">Officer</option>
                <option value="TEAM_LEAD">Team Lead</option>
                <option value="ADMIN">Admin (Dept Head)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="user-squad"
                className="block text-sm font-medium text-slate-800"
              >
                Squad
              </label>
              <select
                id="user-squad"
                disabled={submitting || role === "ADMIN"}
                value={role === "ADMIN" ? "" : squadId}
                onChange={(e) => setSquadId(e.target.value)}
                className="mt-1.5 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 disabled:bg-slate-100 disabled:text-slate-500"
              >
                {role === "ADMIN" ? (
                  <option value="">All Squads (Dept Head)</option>
                ) : (
                  squads.map((sq) => (
                    <option key={sq.id} value={sq.id}>
                      {sq.code} — {sq.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            Role: <strong className="font-semibold text-slate-900">Officer</strong>
            {" · "}
            Squad:{" "}
            <strong className="font-semibold text-slate-900">
              {ownSquad ? `${ownSquad.code} — ${ownSquad.name}` : "Your Squad"}
            </strong>
          </div>
        )}

        {mode === "admin" && role === "TEAM_LEAD" && (
          <p className="text-xs text-slate-600">
            Saving as Team Lead automatically assigns this user as the active Team
            Lead for the selected squad.
          </p>
        )}

        {!isEdit && (
          <div>
            <label
              htmlFor="user-password"
              className="block text-sm font-medium text-slate-800"
            >
              Temporary Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="user-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                disabled={submitting}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="block h-9 w-full rounded-lg border border-slate-300 bg-white pl-3 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 disabled:bg-slate-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            {isEdit ? "Save Changes" : "Create Account"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
