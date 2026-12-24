import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getSession } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  const session = await getSession();

  if (session) {
    if (session.user.mustChangePassword) {
      redirect("/change-password");
    }
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--surface-canvas)] px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-slate-900 tracking-tight">
              IT Ops &amp; App Hub
            </h1>
            <p className="text-xs text-slate-600">
              Sign in with your local squad account
            </p>
          </div>
        </div>

        <div className="mt-6">
          <LoginForm />
        </div>

        <p className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500 leading-relaxed">
          Accounts are provisioned by your Department Head or Squad Team Lead.
          Contact your Team Lead if you need a password reset.
        </p>
      </div>
    </main>
  );
}
