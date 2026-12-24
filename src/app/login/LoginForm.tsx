"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  User,
} from "lucide-react";

function translateLoginError(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) {
    return "Username atau password tidak valid.";
  }
  const lower = raw.toLowerCase();
  if (lower.includes("invalid username or password")) {
    return "Username atau password tidak valid.";
  }
  if (lower.includes("deactivated") || lower.includes("inactive")) {
    return "Akun Anda sedang dinonaktifkan. Hubungi Team Lead atau Department Head.";
  }
  return raw;
}

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [succeeded, setSucceeded] = useState(false);

  function triggerError(message: string) {
    setError(message);
    setShakeKey((k) => k + 1);
  }

  function handlePasswordKey(e: KeyboardEvent<HTMLInputElement>) {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting || succeeded) return;
    setError(null);

    const trimmedUser = username.trim().toLowerCase();
    if (!trimmedUser || !password) {
      triggerError("Masukkan username dan password Anda.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: trimmedUser, password }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (res.status === 429 && typeof data.retryAfterSeconds === "number") {
          const mins = Math.ceil(data.retryAfterSeconds / 60);
          triggerError(
            `Terlalu banyak percobaan gagal. Silakan coba lagi dalam ${mins} menit.`
          );
        } else {
          triggerError(translateLoginError(data.error));
        }
        return;
      }

      setSucceeded(true);
      const destination = data.user?.mustChangePassword
        ? "/change-password"
        : "/dashboard";
      window.setTimeout(() => {
        router.replace(destination);
        router.refresh();
      }, 320);
    } catch {
      triggerError(
        "Tidak dapat terhubung ke server. Periksa koneksi jaringan Anda lalu coba lagi."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const locked = submitting || succeeded;

  return (
    <form
      key={shakeKey > 0 ? `shake-${shakeKey}` : "idle"}
      onSubmit={handleSubmit}
      className={`space-y-4 ${
        shakeKey > 0 ? "animate-form-shake motion-reduce:animate-none" : ""
      }`}
      noValidate
    >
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
          htmlFor="username"
          className="block text-sm font-medium text-slate-800"
        >
          Username
        </label>
        <div className="relative mt-1.5">
          <User
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            required
            disabled={locked}
            suppressHydrationWarning
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Masukkan username Anda"
            aria-describedby="username-hint"
            className="block h-10 w-full rounded-lg border border-[#C6D8D7] bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus-visible:outline-none focus:border-[#00A39D] focus:ring-2 focus:ring-[#00A39D]/25 disabled:bg-slate-50 disabled:text-slate-500"
          />
        </div>
        <p id="username-hint" className="mt-1 text-[11px] text-slate-500">
          Gunakan username lokal tim (bukan alamat email).
        </p>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="password"
            className="block text-sm font-medium text-slate-800"
          >
            Password
          </label>
          {capsLockOn && (
            <span
              role="status"
              className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900"
            >
              <AlertTriangle
                className="h-3 w-3 text-amber-600"
                aria-hidden="true"
              />
              <span>Caps Lock aktif</span>
            </span>
          )}
        </div>
        <div className="relative mt-1.5">
          <Lock
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            disabled={locked}
            suppressHydrationWarning
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={handlePasswordKey}
            onKeyUp={handlePasswordKey}
            onBlur={() => setCapsLockOn(false)}
            placeholder="Masukkan password"
            className="block h-10 w-full rounded-lg border border-[#C6D8D7] bg-white pl-9 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus-visible:outline-none focus:border-[#00A39D] focus:ring-2 focus:ring-[#00A39D]/25 disabled:bg-slate-50 disabled:text-slate-500"
          />
          <button
            type="button"
            disabled={locked}
            suppressHydrationWarning
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 transition-colors hover:bg-[#E6F6F5] hover:text-[#006E6A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00A39D]/35 disabled:opacity-50 cursor-pointer"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={locked}
        suppressHydrationWarning
        className={`group relative flex h-10 w-full items-center justify-center gap-2 overflow-hidden rounded-lg px-4 text-sm font-semibold text-white transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00A39D] focus-visible:ring-offset-2 motion-reduce:transition-none cursor-pointer disabled:cursor-not-allowed ${
          succeeded
            ? "bg-[#006E6A]"
            : "bg-[#00A39D] shadow-xs hover:-translate-y-[1px] hover:bg-[#008984] hover:shadow-md active:translate-y-0 active:scale-[0.99] active:bg-[#006E6A] disabled:opacity-70"
        }`}
      >
        {!locked && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/18 to-transparent transition-transform duration-700 group-hover:translate-x-full motion-reduce:hidden"
          />
        )}
        {succeeded ? (
          <>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Berhasil masuk — mengalihkan...</span>
          </>
        ) : submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Memproses...</span>
          </>
        ) : (
          <>
            <span>Masuk</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </>
        )}
      </button>
    </form>
  );
}
