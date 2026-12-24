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
      aria-label="IT Ops and App Hub overview"
      className="relative hidden overflow-hidden bg-gradient-to-br from-[#061A1B] via-[#0A2E2E] to-[#0F4C4C] text-white lg:flex lg:w-[53%] lg:flex-col lg:justify-between lg:p-10 xl:p-14"
    >
      {/* Faint architectural dot-grid background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            "radial-gradient(rgba(153, 246, 228, 0.32) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Slowly drifting GPU-accelerated mesh blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 h-96 w-96 rounded-full bg-teal-400/20 blur-3xl animate-hub-drift-a motion-reduce:animate-none"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-10 h-96 w-96 rounded-full bg-emerald-400/15 blur-3xl animate-hub-drift-b motion-reduce:animate-none"
      />

      {/* Subtle desktop mouse-follow radial spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-500 motion-reduce:hidden"
        style={{
          opacity: "var(--spot-opacity, 0)",
          background:
            "radial-gradient(460px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(45, 212, 191, 0.14), transparent 70%)",
        }}
      />

      {/* Top brand mark */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <BrandLogo size="lg" variant="dark" animated />
        <div className="flex items-center gap-1.5 rounded-full border border-teal-400/25 bg-white/5 px-3 py-1 font-mono text-[11px] font-medium tracking-wide text-teal-200">
          <span>EIAS</span>
          <span className="text-teal-500">·</span>
          <span>BCOS</span>
          <span className="text-teal-500">·</span>
          <span>RAS</span>
        </div>
      </div>

      {/* Center copy + Connected Hub SVG */}
      <div className="relative z-10 my-auto py-8 space-y-8">
        <div className="max-w-lg space-y-3">
          <h1 className="text-3xl font-semibold tracking-tight text-white xl:text-4xl leading-[1.15]">
            One Hub for Every App &amp; Activity
          </h1>
          <p className="text-sm leading-relaxed text-teal-100/80 xl:text-base">
            Your department&apos;s single source of truth for application
            dossiers, project phases, daily operational logs, and executive
            weekly rollups.
          </p>
        </div>

        {/* Inline SVG Connected Hub Illustration */}
        <div className="max-w-xl rounded-2xl border border-teal-300/15 bg-slate-950/30 p-4 backdrop-blur-xs">
          <svg
            viewBox="0 0 520 220"
            fill="none"
            role="img"
            aria-label="Connected operations hub linking App Dossiers, Projects, Daily Logs, and Weekly Rollup"
            className="h-auto w-full"
          >
            <defs>
              <linearGradient id="conn-line" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.2" />
                <stop offset="50%" stopColor="#5EEAD4" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.2" />
              </linearGradient>
              <radialGradient id="center-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#0F766E" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Static base connector tracks */}
            <path
              d="M260 110 C212 110, 206 52, 164 52"
              stroke="#5EEAD4"
              strokeOpacity="0.22"
              strokeWidth="1.5"
            />
            <path
              d="M260 110 C308 110, 314 52, 356 52"
              stroke="#5EEAD4"
              strokeOpacity="0.22"
              strokeWidth="1.5"
            />
            <path
              d="M260 110 C212 110, 206 168, 164 168"
              stroke="#5EEAD4"
              strokeOpacity="0.22"
              strokeWidth="1.5"
            />
            <path
              d="M260 110 C308 110, 314 168, 356 168"
              stroke="#5EEAD4"
              strokeOpacity="0.22"
              strokeWidth="1.5"
            />

            {/* Animated glowing pulse overlays */}
            <path
              d="M260 110 C212 110, 206 52, 164 52"
              stroke="url(#conn-line)"
              strokeWidth="2"
              strokeDasharray="18 142"
              strokeLinecap="round"
              className="animate-hub-pulse-dash motion-reduce:animate-none"
            />
            <path
              d="M260 110 C308 110, 314 52, 356 52"
              stroke="url(#conn-line)"
              strokeWidth="2"
              strokeDasharray="18 142"
              strokeLinecap="round"
              style={{ animationDelay: "-0.8s" }}
              className="animate-hub-pulse-dash motion-reduce:animate-none"
            />
            <path
              d="M260 110 C212 110, 206 168, 164 168"
              stroke="url(#conn-line)"
              strokeWidth="2"
              strokeDasharray="18 142"
              strokeLinecap="round"
              style={{ animationDelay: "-1.6s" }}
              className="animate-hub-pulse-dash motion-reduce:animate-none"
            />
            <path
              d="M260 110 C308 110, 314 168, 356 168"
              stroke="url(#conn-line)"
              strokeWidth="2"
              strokeDasharray="18 142"
              strokeLinecap="round"
              style={{ animationDelay: "-2.4s" }}
              className="animate-hub-pulse-dash motion-reduce:animate-none"
            />

            {/* Satellite 1: App Dossiers */}
            <g transform="translate(8, 28)">
              <rect
                width="156"
                height="48"
                rx="10"
                fill="#072223"
                stroke="#2DD4BF"
                strokeOpacity="0.35"
              />
              <circle cx="16" cy="24" r="4" fill="#2DD4BF" />
              <text
                x="28"
                y="21"
                fill="#F0FDFA"
                fontSize="11.5"
                fontWeight="600"
                fontFamily="var(--font-sans)"
              >
                App Dossiers
              </text>
              <text
                x="28"
                y="35"
                fill="#99F6E4"
                fillOpacity="0.72"
                fontSize="8.5"
                fontFamily="var(--font-mono)"
              >
                Runbooks &amp; Links
              </text>
            </g>

            {/* Satellite 2: Projects */}
            <g transform="translate(356, 28)">
              <rect
                width="156"
                height="48"
                rx="10"
                fill="#072223"
                stroke="#2DD4BF"
                strokeOpacity="0.35"
              />
              <circle cx="16" cy="24" r="4" fill="#34D399" />
              <text
                x="28"
                y="21"
                fill="#F0FDFA"
                fontSize="11.5"
                fontWeight="600"
                fontFamily="var(--font-sans)"
              >
                Projects
              </text>
              <text
                x="28"
                y="35"
                fill="#99F6E4"
                fillOpacity="0.72"
                fontSize="8.5"
                fontFamily="var(--font-mono)"
              >
                Phases &amp; Codes
              </text>
            </g>

            {/* Satellite 3: Daily Logs */}
            <g transform="translate(8, 144)">
              <rect
                width="156"
                height="48"
                rx="10"
                fill="#072223"
                stroke="#2DD4BF"
                strokeOpacity="0.35"
              />
              <circle cx="16" cy="24" r="4" fill="#38BDF8" />
              <text
                x="28"
                y="21"
                fill="#F0FDFA"
                fontSize="11.5"
                fontWeight="600"
                fontFamily="var(--font-sans)"
              >
                Daily Logs
              </text>
              <text
                x="28"
                y="35"
                fill="#99F6E4"
                fillOpacity="0.72"
                fontSize="8.5"
                fontFamily="var(--font-mono)"
              >
                Multi-PIC · WIB
              </text>
            </g>

            {/* Satellite 4: Weekly Rollup */}
            <g transform="translate(356, 144)">
              <rect
                width="156"
                height="48"
                rx="10"
                fill="#072223"
                stroke="#2DD4BF"
                strokeOpacity="0.35"
              />
              <circle cx="16" cy="24" r="4" fill="#FBBF24" />
              <text
                x="28"
                y="21"
                fill="#F0FDFA"
                fontSize="11.5"
                fontWeight="600"
                fontFamily="var(--font-sans)"
              >
                Weekly Rollup
              </text>
              <text
                x="28"
                y="35"
                fill="#99F6E4"
                fillOpacity="0.72"
                fontSize="8.5"
                fontFamily="var(--font-mono)"
              >
                Highlights &amp; Review
              </text>
            </g>

            {/* Central Hub Core */}
            <circle
              cx="260"
              cy="110"
              r="38"
              fill="url(#center-glow)"
              className="origin-[260px_110px] animate-hub-breathe motion-reduce:animate-none"
            />
            <circle
              cx="260"
              cy="110"
              r="24"
              fill="#0B3B3A"
              stroke="#5EEAD4"
              strokeOpacity="0.75"
              strokeWidth="1.5"
            />
            <path
              d="M260 99L270 104.8V115.2L260 121L250 115.2V104.8L260 99Z"
              stroke="#FFFFFF"
              strokeOpacity="0.5"
              strokeWidth="1.5"
            />
            <circle cx="260" cy="110" r="4" fill="#FFFFFF" />
          </svg>
        </div>
      </div>

      {/* Bottom feature highlights strip */}
      <div className="relative z-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-teal-200/15 pt-5 text-xs text-teal-100/80">
        <span className="inline-flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
          <span>Dynamic Dossiers</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
          <span>Multi-PIC Logs</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2
            className="h-3.5 w-3.5 text-teal-300"
            aria-hidden="true"
          />
          <span>Two-Stage Review</span>
        </span>
      </div>
    </section>
  );
}
