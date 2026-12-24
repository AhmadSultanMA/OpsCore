"use client";

import { useRef, type MouseEvent } from "react";
import { CheckCircle2, Layers, Users } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

export function LoginHero() {
  const containerRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);

  function handleMouseMove(e: MouseEvent<HTMLElement>) {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      el.style.setProperty("--spot-x", `${x}px`);
      el.style.setProperty("--spot-y", `${y}px`);
      el.style.setProperty("--spot-opacity", "1");
      rafRef.current = null;
    });
  }

  function handleMouseLeave() {
    const el = containerRef.current;
    if (!el) return;
    el.style.setProperty("--spot-opacity", "0");
  }

  return (
    <section
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      aria-label="Ringkasan Portal IT Operations & Internal Application Services BSI"
      className="relative hidden overflow-hidden bg-gradient-to-br from-[#032C2B] via-[#005955] to-[#00847F] text-white lg:flex lg:w-[53%] lg:flex-col lg:justify-between lg:p-10 xl:p-14"
    >
      {/* Faint architectural dot-grid texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(rgba(230, 246, 245, 0.36) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Slowly drifting GPU-accelerated BSI Tosca + soft warm Gold blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 h-96 w-96 rounded-full bg-[#00A39D]/28 blur-3xl animate-hub-drift-a motion-reduce:animate-none"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-8 h-96 w-96 rounded-full bg-[#F7AD19]/14 blur-3xl animate-hub-drift-b motion-reduce:animate-none"
      />

      {/* Subtle warm gold-tinted desktop mouse-follow spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-500 motion-reduce:hidden"
        style={{
          opacity: "var(--spot-opacity, 0)",
          background:
            "radial-gradient(460px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(247, 173, 25, 0.13), transparent 70%)",
        }}
      />

      {/* Top brand mark & BSI corporate badge */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <BrandLogo size="lg" variant="dark" animated showSubtitle />
        <div className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/20 bg-white/8 px-3.5 py-1 text-xs font-medium tracking-wide text-white/95 backdrop-blur-xs">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-[#F7AD19] shadow-[0_0_8px_rgba(247,173,25,0.75)]"
          />
          <span>Bank Syariah Indonesia</span>
        </div>
      </div>

      {/* Center copy + Connected Hub SVG */}
      <div className="relative z-10 my-auto space-y-8 py-8">
        <div className="max-w-lg space-y-3">
          <h1 className="text-3xl font-semibold leading-[1.16] tracking-tight text-white xl:text-4xl">
            Satu Pusat Informasi &amp; Aktivitas Departemen
          </h1>
          <p className="text-sm leading-relaxed text-[#E6F6F5]/85 xl:text-base">
            Platform internal IT Operations &amp; Internal Application Services
            BSI untuk dokumentasi aplikasi, fase proyek, log aktivitas harian,
            dan laporan mingguan.
          </p>
        </div>

        {/* Inline SVG Connected Hub Illustration */}
        <div className="max-w-xl rounded-2xl border border-white/15 bg-[#032322]/45 p-4 backdrop-blur-xs">
          <svg
            viewBox="0 0 540 220"
            fill="none"
            role="img"
            aria-label="Hub terhubung antara Dossier Aplikasi, Proyek & Fase, Aktivitas Harian, dan Laporan Mingguan"
            className="h-auto w-full"
          >
            <defs>
              <linearGradient
                id="bsi-pulse-tosca"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#00C8C0" stopOpacity="0.15" />
                <stop offset="50%" stopColor="#5EEAD4" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#00C8C0" stopOpacity="0.15" />
              </linearGradient>
              <linearGradient
                id="bsi-pulse-gold"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#F7AD19" stopOpacity="0.18" />
                <stop offset="50%" stopColor="#FBC547" stopOpacity="0.98" />
                <stop offset="100%" stopColor="#F7AD19" stopOpacity="0.18" />
              </linearGradient>
              <radialGradient id="bsi-center-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FBC547" stopOpacity="0.48" />
                <stop offset="55%" stopColor="#00A39D" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#006E6A" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Static base connector tracks */}
            <path
              d="M270 110 C220 110, 214 52, 172 52"
              stroke="#E6F6F5"
              strokeOpacity="0.22"
              strokeWidth="1.5"
            />
            <path
              d="M270 110 C320 110, 326 52, 368 52"
              stroke="#E6F6F5"
              strokeOpacity="0.22"
              strokeWidth="1.5"
            />
            <path
              d="M270 110 C220 110, 214 168, 172 168"
              stroke="#FBC547"
              strokeOpacity="0.24"
              strokeWidth="1.5"
            />
            <path
              d="M270 110 C320 110, 326 168, 368 168"
              stroke="#FBC547"
              strokeOpacity="0.24"
              strokeWidth="1.5"
            />

            {/* Animated glowing Tosca & Gold pulse overlays */}
            <path
              d="M270 110 C220 110, 214 52, 172 52"
              stroke="url(#bsi-pulse-tosca)"
              strokeWidth="2"
              strokeDasharray="18 142"
              strokeLinecap="round"
              className="animate-hub-pulse-dash motion-reduce:animate-none"
            />
            <path
              d="M270 110 C320 110, 326 52, 368 52"
              stroke="url(#bsi-pulse-tosca)"
              strokeWidth="2"
              strokeDasharray="18 142"
              strokeLinecap="round"
              style={{ animationDelay: "-0.8s" }}
              className="animate-hub-pulse-dash motion-reduce:animate-none"
            />
            <path
              d="M270 110 C220 110, 214 168, 172 168"
              stroke="url(#bsi-pulse-gold)"
              strokeWidth="2"
              strokeDasharray="18 142"
              strokeLinecap="round"
              style={{ animationDelay: "-1.6s" }}
              className="animate-hub-pulse-dash motion-reduce:animate-none"
            />
            <path
              d="M270 110 C320 110, 326 168, 368 168"
              stroke="url(#bsi-pulse-gold)"
              strokeWidth="2"
              strokeDasharray="18 142"
              strokeLinecap="round"
              style={{ animationDelay: "-2.4s" }}
              className="animate-hub-pulse-dash motion-reduce:animate-none"
            />

            {/* Satellite 1: Dossier Aplikasi */}
            <g transform="translate(6, 28)">
              <rect
                width="166"
                height="48"
                rx="10"
                fill="#042726"
                stroke="#00C8C0"
                strokeOpacity="0.38"
              />
              <circle cx="15" cy="24" r="4" fill="#00C8C0" />
              <text
                x="26"
                y="21"
                fill="#FFFFFF"
                fontSize="11.5"
                fontWeight="600"
                fontFamily="var(--font-sans)"
              >
                Dossier Aplikasi
              </text>
              <text
                x="26"
                y="35"
                fill="#E6F6F5"
                fillOpacity="0.78"
                fontSize="8"
                fontFamily="var(--font-mono)"
              >
                Arsitektur, IP &amp; Link
              </text>
            </g>

            {/* Satellite 2: Proyek & Fase */}
            <g transform="translate(368, 28)">
              <rect
                width="166"
                height="48"
                rx="10"
                fill="#042726"
                stroke="#2DD4BF"
                strokeOpacity="0.38"
              />
              <circle cx="15" cy="24" r="4" fill="#2DD4BF" />
              <text
                x="26"
                y="21"
                fill="#FFFFFF"
                fontSize="11.5"
                fontWeight="600"
                fontFamily="var(--font-sans)"
              >
                Proyek &amp; Fase
              </text>
              <text
                x="26"
                y="35"
                fill="#E6F6F5"
                fillOpacity="0.78"
                fontSize="8"
                fontFamily="var(--font-mono)"
              >
                Kode &amp; Target Go-Live
              </text>
            </g>

            {/* Satellite 3: Aktivitas Harian */}
            <g transform="translate(6, 144)">
              <rect
                width="166"
                height="48"
                rx="10"
                fill="#042726"
                stroke="#F7AD19"
                strokeOpacity="0.38"
              />
              <circle cx="15" cy="24" r="4" fill="#F7AD19" />
              <text
                x="26"
                y="21"
                fill="#FFFFFF"
                fontSize="11.5"
                fontWeight="600"
                fontFamily="var(--font-sans)"
              >
                Aktivitas Harian
              </text>
              <text
                x="26"
                y="35"
                fill="#E6F6F5"
                fillOpacity="0.78"
                fontSize="8"
                fontFamily="var(--font-mono)"
              >
                Multi-PIC · WIB
              </text>
            </g>

            {/* Satellite 4: Laporan Mingguan */}
            <g transform="translate(368, 144)">
              <rect
                width="166"
                height="48"
                rx="10"
                fill="#042726"
                stroke="#FBC547"
                strokeOpacity="0.38"
              />
              <circle cx="15" cy="24" r="4" fill="#FBC547" />
              <text
                x="26"
                y="21"
                fill="#FFFFFF"
                fontSize="11.5"
                fontWeight="600"
                fontFamily="var(--font-sans)"
              >
                Laporan Mingguan
              </text>
              <text
                x="26"
                y="35"
                fill="#E6F6F5"
                fillOpacity="0.78"
                fontSize="8"
                fontFamily="var(--font-mono)"
              >
                Highlight &amp; Approval
              </text>
            </g>

            {/* Central Hub Core with BSI Gold accent */}
            <circle
              cx="270"
              cy="110"
              r="38"
              fill="url(#bsi-center-glow)"
              className="origin-[270px_110px] animate-hub-breathe motion-reduce:animate-none"
            />
            <circle
              cx="270"
              cy="110"
              r="24"
              fill="#033937"
              stroke="#00C8C0"
              strokeOpacity="0.78"
              strokeWidth="1.5"
            />
            <path
              d="M270 99L280 104.8V115.2L270 121L260 115.2V104.8L270 99Z"
              stroke="#FFFFFF"
              strokeOpacity="0.55"
              strokeWidth="1.5"
            />
            <circle
              cx="270"
              cy="110"
              r="4.2"
              fill="#F7AD19"
              stroke="#FFFFFF"
              strokeWidth="1"
            />
          </svg>
        </div>
      </div>

      {/* Bottom feature highlights strip + Unit tag */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/15 pt-5 text-xs text-[#E6F6F5]/85">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="inline-flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-[#FBC547]" aria-hidden="true" />
            <span>Dossier Dinamis</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#FBC547]" aria-hidden="true" />
            <span>Log Multi-PIC</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2
              className="h-3.5 w-3.5 text-[#FBC547]"
              aria-hidden="true"
            />
            <span>Approval Berjenjang</span>
          </span>
        </div>
        <span className="font-mono text-[11px] tracking-wide text-white/75">
          Unit: EIAS · BCOS · RAS
        </span>
      </div>
    </section>
  );
}
