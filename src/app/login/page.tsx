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
    <main className="flex min-h-screen flex-col bg-[#F4F8F8] lg:flex-row">
      {/* Compact animated BSI Tosca header banner on mobile / tablet */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#032C2B] via-[#005955] to-[#00847F] px-5 py-6 text-white lg:hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(rgba(230, 246, 245, 0.36) 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
        />
        <div className="relative z-10 mx-auto flex max-w-md items-center justify-between gap-3">
          <BrandLogo size="md" variant="dark" animated />
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-2.5 py-0.5 text-[11px] font-medium text-white/95">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[#F7AD19]"
            />
            <span>Bank Syariah Indonesia</span>
          </span>
        </div>
      </div>

      {/* Desktop left visual hero panel */}
      <LoginHero />

      {/* Right sign-in panel */}
      <section className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE7E6] bg-white shadow-[0_12px_40px_-14px_rgba(3,44,43,0.12)] animate-card-enter motion-reduce:animate-none">
          {/* Thin BSI Tosca-to-Gold top accent bar */}
          <div
            aria-hidden="true"
            className="h-[3px] w-full bg-gradient-to-r from-[#00A39D] via-[#008984] to-[#F7AD19]"
          />

          <div className="p-7 sm:p-8">
            <div className="space-y-1.5">
              <div className="mb-4 lg:hidden">
                <BrandLogo size="sm" variant="light" />
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                Selamat Datang
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Masuk menggunakan akun lokal tim IT Operations &amp; Internal
                Application Services.
              </p>
            </div>

            <div className="mt-6">
              <LoginForm />
            </div>

            <p className="mt-6 border-t border-[#E8F0F0] pt-4 text-xs leading-relaxed text-slate-500">
              Akun dikelola oleh Department Head atau Team Lead masing-masing
              tim. Hubungi Team Lead Anda jika memerlukan reset password.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
