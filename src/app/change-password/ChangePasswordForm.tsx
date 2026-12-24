"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, CheckCircle2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/Button";

export interface ChangePasswordFormProps {
  mustChangePassword: boolean;
  username: string;
}

export function ChangePasswordForm({
  mustChangePassword,
  username,
}: ChangePasswordFormProps) {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Lengkapi seluruh kolom password terlebih dahulu.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password baru minimal terdiri dari 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Password baru dan konfirmasi password tidak cocok.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("Password baru harus berbeda dari password saat ini.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Gagal memperbarui password. Silakan coba lagi.");
        return;
      }

      setSuccess(true);
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <div className="space-y-5">
      {mustChangePassword && (
        <div
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-950"
        >
          Akun Anda (<span className="font-mono font-medium">@{username}</span>)
          wajib mengganti password sebelum mengakses workspace.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-[#B2E6E4] bg-[#E6F6F5] px-3.5 py-2.5 text-sm text-[#006E6A]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00A39D]" aria-hidden="true" />
          <span>Password diperbarui — mengalihkan ke workspace...</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="currentPassword"
            className="block text-sm font-medium text-slate-800"
          >
            Password saat ini
          </label>
          <input
            id="currentPassword"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            disabled={submitting || success}
            suppressHydrationWarning
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="mt-1.5 block h-10 w-full rounded-lg border border-[#C6D8D7] bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus-visible:outline-none focus:border-[#00A39D] focus:ring-2 focus:ring-[#00A39D]/25 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label
            htmlFor="newPassword"
            className="block text-sm font-medium text-slate-800"
          >
            Password baru
          </label>
          <input
            id="newPassword"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            required
            disabled={submitting || success}
            suppressHydrationWarning
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimal 8 karakter"
            className="mt-1.5 block h-10 w-full rounded-lg border border-[#C6D8D7] bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus-visible:outline-none focus:border-[#00A39D] focus:ring-2 focus:ring-[#00A39D]/25 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label
            htmlFor="confirmPassword"
            className="block text-sm font-medium text-slate-800"
          >
            Konfirmasi password baru
          </label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            disabled={submitting || success}
            suppressHydrationWarning
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="mt-1.5 block h-10 w-full rounded-lg border border-[#C6D8D7] bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus-visible:outline-none focus:border-[#00A39D] focus:ring-2 focus:ring-[#00A39D]/25 disabled:bg-slate-50"
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={submitting}
          disabled={success}
          className="w-full"
        >
          {submitting ? "Memperbarui password..." : "Perbarui Password"}
        </Button>
      </form>

      <div className="flex items-center justify-between border-t border-[#E8F0F0] pt-4 text-xs">
        {!mustChangePassword ? (
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-[#006E6A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Kembali ke dashboard
          </Link>
        ) : (
          <span className="text-slate-500">Sesi aktif lainnya akan otomatis keluar.</span>
        )}

        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="inline-flex items-center gap-1.5 font-medium text-rose-700 hover:text-rose-800 disabled:opacity-50 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          {signingOut ? "Keluar..." : "Keluar"}
        </button>
      </div>
    </div>
  );
}
