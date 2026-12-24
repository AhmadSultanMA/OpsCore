"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  KeyRound,
  LogOut,
  Menu,
  Building2,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { Badge } from "@/components/ui/Badge";

const ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: "/dashboard", title: "Dashboard" },
  { prefix: "/apps", title: "Applications" },
  { prefix: "/activities", title: "Team Activities" },
  { prefix: "/approvals", title: "Daily Approvals" },
  { prefix: "/weekly", title: "Weekly Reports" },
  { prefix: "/highlights", title: "Highlights" },
  { prefix: "/team/members", title: "Team Members" },
  { prefix: "/admin/users", title: "Admin Users" },
  { prefix: "/audit-logs", title: "Audit Logs" },
];

function resolvePageTitle(pathname: string): string {
  const match = ROUTE_TITLES.find(
    (entry) =>
      pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`)
  );
  return match?.title ?? "Workspace";
}

export interface TopbarProps {
  user: SessionUser;
  onOpenMobileMenu: () => void;
}

export function Topbar({ user, onOpenMobileMenu }: TopbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setMenuOpen(false);
      router.replace("/login");
      router.refresh();
    }
  }

  const pageTitle = resolvePageTitle(pathname);
  const squadScope =
    user.role === "ADMIN"
      ? "All Teams"
      : user.squad
        ? user.squad.code
        : "Unassigned";

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          suppressHydrationWarning
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <h1 className="truncate text-base font-semibold text-slate-900 tracking-tight">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-3">
        <Badge variant="neutral" size="md" className="hidden sm:inline-flex">
          <Building2 className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <span>{squadScope}</span>
        </Badge>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            suppressHydrationWarning
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-800 transition-colors hover:bg-slate-50 cursor-pointer"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-[11px] font-semibold text-white">
              {user.displayName.slice(0, 2).toUpperCase()}
            </span>
            <span className="hidden sm:inline max-w-[140px] truncate font-medium">
              {user.displayName}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white py-1.5 shadow-[0_14px_36px_-8px_rgba(15,23,42,0.2)] ring-1 ring-slate-200 z-30"
            >
              <div className="border-b border-slate-100 px-3.5 py-2.5">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {user.displayName}
                </p>
                <p className="truncate text-xs text-slate-500 font-mono">
                  @{user.username}
                </p>
                <p className="mt-1 truncate text-xs text-slate-600">
                  {user.role === "ADMIN"
                    ? "Department Head · All Teams"
                    : user.squad
                      ? `${user.squad.code} · ${user.squad.name}`
                      : user.role}
                </p>
              </div>

              <div className="py-1">
                <Link
                  href="/change-password"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-slate-950"
                >
                  <KeyRound className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  <span>Change password</span>
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  disabled={signingOut}
                  onClick={handleSignOut}
                  suppressHydrationWarning
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                >
                  <LogOut className="h-4 w-4 text-rose-600" aria-hidden="true" />
                  <span>{signingOut ? "Signing out..." : "Sign out"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
