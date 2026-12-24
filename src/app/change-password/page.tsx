import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ChangePasswordForm } from "./ChangePasswordForm";

export default async function ChangePasswordPage() {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--surface-canvas)] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-[0_12px_36px_-14px_rgba(15,23,42,0.1)]">
        <div className="flex items-center gap-3">
          <BrandLogo size="md" showText={false} />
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
