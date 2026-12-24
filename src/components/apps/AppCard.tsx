import Link from "next/link";
import { Eye, Layers, Pencil, UserCheck } from "lucide-react";
import type { AppStatus, Criticality } from "@prisma/client";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";

export interface AppListItem {
  id: string;
  code: string;
  name: string;
  aliases: string[];
  summary: string | null;
  squadId: string;
  status: AppStatus;
  criticality: Criticality;
  version: number;
  archivedAt: string | null;
  blockCount: number;
  squad: {
    id: string;
    code: string;
    name: string;
    unit: {
      id: string;
      code: string;
      name: string;
    };
  };
  ownerTeamLead: {
    id: string;
    username: string;
    displayName: string;
  };
  sme1: {
    id: string;
    username: string;
    displayName: string;
  } | null;
  sme2: {
    id: string;
    username: string;
    displayName: string;
  } | null;
  extraEditorsCount: number;
  canEdit: boolean;
  canManageAccess: boolean;
}

const CRITICALITY_BADGE: Record<
  Criticality,
  { label: string; variant: BadgeVariant }
> = {
  CRITICAL: { label: "Critical", variant: "danger" },
  HIGH: { label: "High", variant: "warning" },
  MODERATE: { label: "Moderate", variant: "info" },
  LOW: { label: "Low", variant: "neutral" },
};

const STATUS_BADGE: Record<AppStatus, { label: string; variant: BadgeVariant }> =
  {
    ACTIVE: { label: "Active", variant: "success" },
    MAINTENANCE: { label: "Maintenance", variant: "warning" },
    PLANNED: { label: "Planned", variant: "info" },
    DEPRECATED: { label: "Deprecated", variant: "neutral" },
    ARCHIVED: { label: "Archived", variant: "danger" },
  };

export interface AppCardProps {
  app: AppListItem;
}

export function AppCard({ app }: AppCardProps) {
  const crit = CRITICALITY_BADGE[app.criticality];
  const stat = STATUS_BADGE[app.status];
  const isArchived = app.status === "ARCHIVED" || Boolean(app.archivedAt);

  return (
    <Link
      href={`/apps/${app.id}`}
      className={`group flex flex-col justify-between rounded-xl border bg-white p-5 transition-colors duration-150 ${
        isArchived
          ? "border-slate-200 bg-slate-50/70 hover:border-slate-300"
          : "border-slate-200 hover:border-teal-500"
      }`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 font-mono text-xs font-semibold text-teal-900">
              {app.code}
            </span>
            <Badge variant={crit.variant} size="sm">
              {crit.label}
            </Badge>
            <Badge variant={stat.variant} size="sm">
              {stat.label}
            </Badge>
          </div>

          <Badge variant={app.canEdit ? "primary" : "neutral"} size="sm">
            {app.canEdit ? (
              <>
                <Pencil className="h-3 w-3" aria-hidden="true" />
                <span>Can Edit</span>
              </>
            ) : (
              <>
                <Eye className="h-3 w-3" aria-hidden="true" />
                <span>Read-Only</span>
              </>
            )}
          </Badge>
        </div>

        <h3 className="mt-3 text-base font-semibold text-slate-900 group-hover:text-teal-800 transition-colors">
          {app.name}
        </h3>

        {app.aliases.length > 0 && (
          <p className="mt-0.5 truncate text-xs text-slate-500">
            Aliases: {app.aliases.join(", ")}
          </p>
        )}

        <p className="mt-2 line-clamp-2 text-sm text-slate-600 leading-relaxed">
          {app.summary || "No operational summary documented yet."}
        </p>
      </div>

      <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-medium text-slate-700">
            <span className="font-mono">{app.squad.code}</span> ·{" "}
            {app.squad.unit.code}
          </span>
          <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums shrink-0">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            {app.blockCount} {app.blockCount === 1 ? "block" : "blocks"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-500">
          <span className="inline-flex items-center gap-1">
            <UserCheck className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            TL: <strong className="font-medium text-slate-700">{app.ownerTeamLead.displayName}</strong>
          </span>
          <span>
            SME 1:{" "}
            <strong className="font-medium text-slate-700">
              {app.sme1 ? app.sme1.displayName : "Unassigned"}
            </strong>
          </span>
          {app.sme2 && (
            <span>
              SME 2:{" "}
              <strong className="font-medium text-slate-700">
                {app.sme2.displayName}
              </strong>
            </span>
          )}
          {app.extraEditorsCount > 0 && (
            <span className="tabular-nums text-teal-800">
              +{app.extraEditorsCount} editor
              {app.extraEditorsCount === 1 ? "" : "s"}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
