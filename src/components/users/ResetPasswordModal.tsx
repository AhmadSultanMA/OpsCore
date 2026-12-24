"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { UserRecord } from "./UserTable";

export interface ResetPasswordModalProps {
  open: boolean;
  user: UserRecord | null;
  onClose: () => void;
  onResetComplete: (userId: string) => void;
}

export function ResetPasswordModal({
  open,
  user,
  onClose,
  onResetComplete,
}: ResetPasswordModalProps) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNewPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setError(null);
  }, [open, user]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user) return;
    setError(null);

    if (newPassword.length < 8) {
      setError("Temporary password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Password confirmation does not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/users/${user.id}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to reset password.");
        return;
      }

      onResetComplete(user.id);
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
      title={user ? `Reset Password - ${user.displayName}` : "Reset Password"}
      description={
        user
          ? `Set a new temporary password for @${user.username}. All active sessions will be signed out immediately.`
          : undefined
      }
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="reset-new-password"
            className="block text-sm font-medium text-slate-800"
          >
            New Temporary Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="reset-new-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              autoFocus
              disabled={submitting}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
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

        <div>
          <label
            htmlFor="reset-confirm-password"
            className="block text-sm font-medium text-slate-800"
          >
            Confirm Temporary Password
          </label>
          <input
            id="reset-confirm-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            disabled={submitting}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter temporary password"
            className="mt-1.5 block h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 disabled:bg-slate-50"
          />
        </div>

        <p className="text-xs text-slate-600">
          The user will be required to choose a personal password on their next
          sign-in.
        </p>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            Reset Password
          </Button>
        </div>
      </form>
    </Modal>
  );
}
