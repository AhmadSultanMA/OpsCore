import { redirect } from "next/navigation";
import { KeyRound } from "lucide-react";
import { getSession } from "@/lib/auth";
import { ChangePasswordForm } from "./ChangePasswordForm";

export default async function ChangePasswordPage() {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--surface-canvas)] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-slate-900 tracking-tight">
              Update password
            </h1>
            <p className="text-xs text-slate-600">
              Signed in as {session.user.displayName}
            </p>
          </div>
        </div>

        <div className="mt-6">
          <ChangePasswordForm
            mustChangePassword={session.user.mustChangePassword}
            username={session.user.username}
          />
        </div>
      </div>
    </main>
  );
}
