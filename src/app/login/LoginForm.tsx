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
      triggerError("Enter both your username and password.");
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
            `Too many failed attempts. Wait ${mins} minute${mins === 1 ? "" : "s"} before trying again.`
          );
        } else {
          triggerError(data.error ?? "Invalid username or password.");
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
        "Could not reach the server. Check your connection and try again."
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
            placeholder="Enter your username"
            aria-describedby="username-hint"
            className="block h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus-visible:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/30 disabled:bg-slate-50 disabled:text-slate-500"
          />
        </div>
        <p id="username-hint" className="mt-1 text-[11px] text-slate-500">
          Use your local team username (not email address).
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
              <span>Caps Lock is on</span>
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
            placeholder="Enter your password"
            className="block h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus-visible:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/30 disabled:bg-slate-50 disabled:text-slate-500"
          />
          <button
            type="button"
            disabled={locked}
            suppressHydrationWarning
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:opacity-50 cursor-pointer"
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
        className={`group relative flex h-10 w-full items-center justify-center gap-2 overflow-hidden rounded-lg px-4 text-sm font-semibold text-white transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 motion-reduce:transition-none cursor-pointer disabled:cursor-not-allowed ${
          succeeded
            ? "bg-emerald-600"
            : "bg-teal-700 shadow-xs hover:-translate-y-[1px] hover:bg-teal-800 hover:shadow-md active:translate-y-0 active:scale-[0.99] disabled:opacity-70"
        }`}
      >
        {!locked && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 group-hover:translate-x-full motion-reduce:hidden"
          />
        )}
        {succeeded ? (
          <>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Signed in — redirecting...</span>
          </>
        ) : submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Signing in...</span>
          </>
        ) : (
          <>
            <span>Sign in</span>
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
