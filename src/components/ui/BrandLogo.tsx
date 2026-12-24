"use client";

import { useId } from "react";

export interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  collapsed?: boolean;
  variant?: "light" | "dark";
  animated?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: "h-8 w-8", title: "text-sm", subtitle: "text-[10px]" },
  md: { box: "h-10 w-10", title: "text-base", subtitle: "text-xs" },
  lg: { box: "h-12 w-12", title: "text-lg", subtitle: "text-xs" },
} as const;

export function BrandLogo({
  size = "md",
  showText = true,
  collapsed = false,
  variant = "light",
  animated = false,
  className = "",
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `hub-bg-${uid}`;
  const coreId = `hub-core-${uid}`;
  const dims = SIZE_MAP[size];
  const isDark = variant === "dark";

  return (
    <span
      className={`group/logo inline-flex min-w-0 items-center gap-2.5 select-none ${className}`}
    >
      <span
        className={`relative inline-flex shrink-0 items-center justify-center ${dims.box}`}
      >
        <svg
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="h-full w-full drop-shadow-[0_4px_12px_rgba(4,47,46,0.22)]"
        >
          <defs>
            <linearGradient
              id={bgId}
              x1="8"
              y1="4"
              x2="56"
              y2="60"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#0D9488" />
              <stop offset="52%" stopColor="#0F766E" />
              <stop offset="100%" stopColor="#042F2E" />
            </linearGradient>
            <radialGradient id={coreId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#99F6E4" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#14B8A6" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
          <rect
            x="2.75"
            y="2.75"
            width="58.5"
            height="58.5"
            rx="15.25"
            stroke="#FFFFFF"
            strokeOpacity="0.18"
            strokeWidth="1.5"
          />

          <path
            d="M32 14L48 23.2V40.8L32 50L16 40.8V23.2L32 14Z"
            stroke="#FFFFFF"
            strokeOpacity="0.34"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M32 14V32M32 32L48 40.8M32 32L16 40.8"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          <circle cx="32" cy="14" r="3.6" fill="#FFFFFF" />
          <circle cx="48" cy="40.8" r="3.6" fill="#FFFFFF" />
          <circle cx="16" cy="40.8" r="3.6" fill="#FFFFFF" />

          <circle cx="48" cy="23.2" r="2.2" fill="#99F6E4" fillOpacity="0.85" />
          <circle cx="16" cy="23.2" r="2.2" fill="#99F6E4" fillOpacity="0.85" />
          <circle cx="32" cy="50" r="2.2" fill="#99F6E4" fillOpacity="0.85" />

          <circle
            cx="32"
            cy="32"
            r="10"
            fill={`url(#${coreId})`}
            className={
              animated
                ? "origin-center animate-hub-breathe motion-reduce:animate-none"
                : "origin-center transition-opacity duration-300 opacity-85 group-hover/logo:opacity-100"
            }
          />
          <circle cx="32" cy="32" r="4.5" fill="#FFFFFF" />
        </svg>
      </span>

      {showText && !collapsed && (
        <span className="min-w-0 leading-tight">
          <span
            className={`block truncate font-semibold tracking-tight ${dims.title} ${
              isDark ? "text-white" : "text-slate-900"
            }`}
          >
            IT Ops &amp; App Hub
          </span>
          {size === "lg" && (
            <span
              className={`block truncate font-mono uppercase tracking-wider ${dims.subtitle} ${
                isDark ? "text-teal-200/80" : "text-slate-500"
              }`}
            >
              Operations Command
            </span>
          )}
        </span>
      )}
    </span>
  );
}
