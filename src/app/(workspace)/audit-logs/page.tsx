import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  AuditLogsClient,
  type AuditLogRow,
} from "@/components/audit/AuditLogsClient";

export default async function AuditLogsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (session.user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Admin access required
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Only the Department Head (Admin) can view the system activity and
              audit trail logs.
            </p>
            <div className="mt-4">
              <Link
                href="/dashboard"
                className="text-sm font-medium text-teal-700 underline hover:text-teal-800"
              >
                Return to Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const [total, rawLogs, squads, distinctEntities] = await Promise.all([
    db.auditLog.count(),
    db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        actorId: true,
        entityType: true,
        entityId: true,
        action: true,
        squadId: true,
        metadata: true,
        createdAt: true,
        actor: {
          select: {
            id: true,
            username: true,
            displayName: true,
            role: true,
          },
        },
      },
    }),
    db.squad.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true },
    }),
    db.auditLog.findMany({
      distinct: ["entityType"],
      orderBy: { entityType: "asc" },
      select: { entityType: true },
    }),
  ]);

  const initialLogs: AuditLogRow[] = rawLogs.map((log) => ({
    id: log.id,
    actorId: log.actorId,
    entityType: log.entityType,
    entityId: log.entityId,
    action: log.action,
    squadId: log.squadId,
    metadata:
      log.metadata && typeof log.metadata === "object" && !Array.isArray(log.metadata)
        ? (log.metadata as Record<string, unknown>)
        : {},
    createdAt: log.createdAt.toISOString(),
    actor: log.actor,
  }));

  const entityTypes = distinctEntities.map((e) => e.entityType);

  return (
    <AuditLogsClient
      initialLogs={initialLogs}
      initialTotal={total}
      squads={squads}
      entityTypes={entityTypes}
    />
  );
}
