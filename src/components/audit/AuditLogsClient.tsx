"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  ScrollText,
  Search,
} from "lucide-react";
import type { Role } from "@prisma/client";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";

export interface AuditLogRow {
  id: string;
  actorId: string | null;
  entityType: string;
  entityId: string;
  action: string;
  squadId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  actor: {
    id: string;
    username: string;
    displayName: string;
    role: Role;
  } | null;
}

export interface AuditLogsClientProps {
  initialLogs: AuditLogRow[];
  initialTotal: number;
  squads: Array<{ id: string; code: string; name: string }>;
  entityTypes: string[];
}

function formatWibDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 19).replace("T", " ");
  }
}

function actionVariant(action: string): BadgeVariant {
  if (action.includes("DELETE") || action.includes("ARCHIVE") || action.includes("DEACTIVAT")) {
    return "danger";
  }
  if (action.includes("REVISION") || action.includes("REOPEN") || action.includes("WITHDRAW")) {
    return "warning";
  }
  if (action.includes("APPROV") || action.includes("CREATE")) {
    return "success";
  }
  if (action.includes("UPDATE") || action.includes("SUBMIT") || action.includes("SYNC")) {
    return "info";
  }
  return "neutral";
}

function summarizeMetadata(meta: Record<string, unknown>): string {
  const parts: string[] = [];
  for (const key of ["code", "name", "title", "weekKey", "status", "actorRole", "username"]) {
    const val = meta[key];
    if (typeof val === "string" && val.trim()) {
      parts.push(`${key}: ${val}`);
    } else if (typeof val === "number") {
      parts.push(`${key}: ${val}`);
    }
  }
  if (parts.length > 0) return parts.join(" · ");
  const keys = Object.keys(meta);
  return keys.length > 0 ? keys.join(", ") : "-";
}

export function AuditLogsClient({
  initialLogs,
  initialTotal,
  squads,
  entityTypes,
}: AuditLogsClientProps) {
  const { toast } = useToast();
  const [logs, setLogs] = useState<AuditLogRow[]>(initialLogs);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(
    Math.max(1, Math.ceil(initialTotal / 30))
  );
  const [q, setQ] = useState("");
  const [entityType, setEntityType] = useState("ALL");
  const [squadId, setSquadId] = useState("ALL");
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const isFirstRender = useRef(true);

  const squadCodeById = useMemo(
    () => new Map(squads.map((s) => [s.id, s.code])),
    [squads]
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("limit", "30");
        if (q.trim()) params.set("q", q.trim());
        if (entityType !== "ALL") params.set("entityType", entityType);
        if (squadId !== "ALL") params.set("squadId", squadId);

        const res = await fetch(`/api/audit-logs?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        setLogs(data.logs ?? []);
        setTotal(data.pagination?.total ?? 0);
        setTotalPages(data.pagination?.totalPages ?? 1);
      } catch (err) {
        if ((err as { name?: string }).name !== "AbortError") {
          toast({
            variant: "error",
            title: "Failed to load audit logs",
            description: "Please try again.",
          });
        }
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, entityType, squadId, page, toast]);

  const hasFilters = Boolean(q.trim()) || entityType !== "ALL" || squadId !== "ALL";

  function handleReset() {
    setPage(1);
    setQ("");
    setEntityType("ALL");
    setSquadId("ALL");
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
          Activity &amp; Audit Log
        </h2>
        <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
          {total} recorded {total === 1 ? "event" : "events"} · All times in WIB
          (UTC+7) · Admin read-only view
        </p>
      </div>

      {/* Filter strip */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
            placeholder="Search action, entity, ID, or user..."
            aria-label="Search audit logs"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
          />
          {loading && (
            <Loader2
              className="absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-teal-700"
              aria-hidden="true"
            />
          )}
        </div>

        <select
          aria-label="Filter by entity type"
          value={entityType}
          onChange={(e) => {
            setPage(1);
            setEntityType(e.target.value);
          }}
          className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700"
        >
          <option value="ALL">All Entities</option>
          {entityTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by team"
          value={squadId}
          onChange={(e) => {
            setPage(1);
            setSquadId(e.target.value);
          }}
          className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700"
        >
          <option value="ALL">All Teams</option>
          <option value="NONE">System / Global</option>
          {squads.map((sq) => (
            <option key={sq.id} value={sq.id}>
              {sq.code} - {sq.name}
            </option>
          ))}
        </select>

        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </Button>
        )}
      </div>

      {/* Log Table */}
      {logs.length === 0 ? (
        <EmptyState
          icon={<ScrollText className="h-5 w-5" aria-hidden="true" />}
          title="No audit log entries found"
          description="Try clearing your search or filter selections."
          action={
            hasFilters ? (
              <Button variant="secondary" size="sm" onClick={handleReset}>
                Reset filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-4 py-2.5">Time (WIB)</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Entity</th>
                <th className="px-4 py-2.5">Team</th>
                <th className="px-4 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((row) => {
                const isExpanded = expandedId === row.id;
                const hasMeta =
                  row.metadata && Object.keys(row.metadata).length > 0;
                const teamCode = row.squadId
                  ? squadCodeById.get(row.squadId) ?? "-"
                  : "Global";

                return (
                  <tr
                    key={row.id}
                    className="align-top hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="px-4 py-2.5 whitespace-nowrap font-mono text-slate-600 tabular-nums">
                      {formatWibDateTime(row.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      {row.actor ? (
                        <div>
                          <span className="font-medium text-slate-900">
                            {row.actor.displayName}
                          </span>
                          <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                            @{row.actor.username}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">System</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Badge
                        variant={actionVariant(row.action)}
                        size="sm"
                        className="font-mono"
                      >
                        {row.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span className="font-medium text-slate-800">
                        {row.entityType}
                      </span>
                      <p className="font-mono text-[11px] text-slate-400">
                        {row.entityId.slice(0, 8)}
                      </p>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap font-mono text-slate-600">
                      {teamCode}
                    </td>
                    <td className="px-4 py-2.5 max-w-[340px]">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-slate-700 break-words">
                          {summarizeMetadata(row.metadata)}
                        </span>
                        {hasMeta && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : row.id)
                            }
                            className="shrink-0 font-mono text-[11px] font-medium text-teal-700 hover:underline cursor-pointer"
                          >
                            {isExpanded ? "Hide" : "JSON"}
                          </button>
                        )}
                      </div>
                      {isExpanded && hasMeta && (
                        <pre className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] text-slate-700">
                          {JSON.stringify(row.metadata, null, 2)}
                        </pre>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
          <span>
            Page <strong>{page}</strong> of <strong>{totalPages}</strong> (
            {total} total)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Prev</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
