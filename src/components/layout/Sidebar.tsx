"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  AppWindow,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileBarChart2,
  Flame,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@prisma/client";
import type { SessionUser } from "@/lib/auth";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  readOnlyHint?: boolean;
}

const ROLE_META: Record<Role, { label: string; variant: BadgeVariant }> = {
  ADMIN: { label: "Admin", variant: "primary" },
  TEAM_LEAD: { label: "Team Lead", variant: "info" },
  OFFICER: { label: "Officer", variant: "neutral" },
};

function getNavItemsForRole(role: Role): NavItem[] {
  if (role === "ADMIN") {
    return [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/apps", label: "Applications", icon: AppWindow },
      { href: "/activities", label: "Activities", icon: Activity },
      { href: "/weekly", label: "Weekly Reports", icon: FileBarChart2 },
      { href: "/highlights", label: "Highlights", icon: Flame },
      { href: "/admin/users", label: "Admin Users", icon: Users },
      { href: "/audit-logs", label: "Audit Logs", icon: ScrollText },
    ];
  }

  if (role === "TEAM_LEAD") {
    return [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/apps", label: "Applications", icon: AppWindow },
      { href: "/activities", label: "Activities", icon: Activity },
      { href: "/approvals", label: "Approvals", icon: CheckSquare },
      { href: "/weekly", label: "Weekly Reports", icon: FileBarChart2 },
      { href: "/highlights", label: "Highlights", icon: Flame },
      { href: "/team/members", label: "Team Members", icon: Users },
    ];
  }

  return [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/apps", label: "Applications", icon: AppWindow },
    { href: "/activities", label: "Activities", icon: Activity },
    {
      href: "/weekly",
      label: "Weekly Reports",
      icon: FileBarChart2,
      readOnlyHint: true,
    },
  ];
}

export interface SidebarProps {
  user: SessionUser;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  user,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const navItems = getNavItemsForRole(user.role);
  const roleMeta = ROLE_META[user.role];
  const squadLabel =
    user.role === "ADMIN"
      ? "All Teams"
      : user.squad
        ? `${user.squad.code} · ${user.squad.name}`
        : "Unassigned Team";

  const renderContent = (isCompact: boolean, isMobile: boolean) => (
    <div className="flex h-full flex-col bg-[var(--surface-chrome)] border-r border-slate-200">
      <div className="flex h-14 items-center justify-between border-b border-slate-200 px-3.5">
        <Link
          href="/dashboard"
          onClick={isMobile ? onCloseMobile : undefined}
          className="flex min-w-0 items-center gap-2.5 text-slate-900"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          {!isCompact && (
            <span className="truncate text-sm font-semibold tracking-tight">
              IT Ops &amp; App Hub
            </span>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isCompact ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!isCompact}
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
          >
            {isCompact ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      <nav
        aria-label="Primary workspace navigation"
        className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={isMobile ? onCloseMobile : undefined}
              title={isCompact ? item.label : undefined}
              aria-current={isActive ? "page" : undefined}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150 ${isActive
                  ? "bg-teal-50 text-teal-900 ring-1 ring-inset ring-teal-200"
                  : "text-slate-700 hover:bg-slate-200/60 hover:text-slate-950"
                } ${isCompact ? "justify-center" : ""}`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${isActive ? "text-teal-700" : "text-slate-500"
                  }`}
                aria-hidden="true"
              />
              {!isCompact && (
                <>
                  <span className="truncate flex-1">{item.label}</span>
                  {item.readOnlyHint && (
                    <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      Read
                    </span>
                  )}
                </>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-3">
        {isCompact ? (
          <div
            className="flex flex-col items-center gap-1"
            title={`${user.displayName} (${roleMeta.label}) - ${squadLabel}`}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-700 text-xs font-semibold text-white">
              {user.displayName.slice(0, 2).toUpperCase()}
            </span>
          </div>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-semibold text-slate-900">
                {user.displayName}
              </p>
              <Badge variant={roleMeta.variant} size="sm">
                {roleMeta.label}
              </Badge>
            </div>
            <p
              className="mt-1 truncate text-xs text-slate-600"
              title={squadLabel}
            >
              {squadLabel}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 transition-[width] duration-150 ${collapsed ? "lg:w-[72px]" : "lg:w-64"
          }`}
      >
        <div className="sticky top-0 h-screen w-full">
          {renderContent(collapsed, false)}
        </div>
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-64 max-w-[85vw] h-full shadow-[0_20px_50px_-12px_rgba(15,23,42,0.25)]">
            {renderContent(false, true)}
          </div>
        </div>
      )}
    </>
  );
}
