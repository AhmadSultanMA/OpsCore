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
    <main className="flex min-h-screen items-center justify-center bg-[#F4F8F8] px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE7E6] bg-white shadow-[0_12px_36px_-14px_rgba(3,44,43,0.12)]">
        <div
          aria-hidden="true"
          className="h-[3px] w-full bg-gradient-to-r from-[#00A39D] via-[#008984] to-[#F7AD19]"
        />

        <div className="p-7">
          <div className="flex items-center gap-3">
            <BrandLogo size="md" showText={false} />
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                Perbarui Password
              </h1>
              <p className="text-xs text-slate-600">
                Masuk sebagai {session.user.displayName}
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
      </div>
    </main>
  );
}
