import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { LoginHero } from "./LoginHero";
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
    <main className="flex min-h-screen flex-col bg-[#F8FAFC] lg:flex-row">
      {/* Compact animated dark header banner on mobile / tablet */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#061A1B] via-[#0A2E2E] to-[#0F4C4C] px-5 py-6 text-white lg:hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(rgba(153, 246, 228, 0.35) 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
        />
        <div className="relative z-10 mx-auto flex max-w-md items-center justify-between gap-3">
          <BrandLogo size="md" variant="dark" animated />
          <span className="rounded-full border border-teal-400/25 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] font-medium text-teal-200">
            EIAS · BCOS · RAS
          </span>
        </div>
      </div>

      {/* Desktop left visual hero panel */}
      <LoginHero />

      {/* Right sign-in panel */}
      <section className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-7 shadow-[0_12px_40px_-14px_rgba(15,23,42,0.12)] sm:p-8 animate-card-enter motion-reduce:animate-none">
          <div className="space-y-1.5">
            <div className="mb-4 lg:hidden">
              <BrandLogo size="sm" variant="light" />
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              Welcome back
            </h2>
            <p className="text-sm text-slate-600">
              Sign in with your local team username
            </p>
          </div>

          <div className="mt-6">
            <LoginForm />
          </div>

          <p className="mt-6 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
            Accounts are provisioned by your Department Head or TL. Contact your
            TL if you need a password reset.
          </p>
        </div>
      </section>
    </main>
  );
}
