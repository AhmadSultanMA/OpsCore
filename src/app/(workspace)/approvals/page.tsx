import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import type { ActivityRecord } from "@/components/activities/StatusBadge";
import { ApprovalsQueue } from "./ApprovalsQueue";

export default async function ApprovalsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const { user } = session;

  if (user.role === "OFFICER") {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Team Lead access required
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Daily activity approvals are managed by your TL. You can track
              your submitted and returned logs on the Team Activities page.
            </p>
            <div className="mt-4">
              <Link
                href="/activities"
                className="text-sm font-medium text-teal-700 underline hover:text-teal-800"
              >
                Go to Team Activities
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isAdmin = user.role === "ADMIN";
  const squadScope = isAdmin ? undefined : user.squadId ?? "__NONE__";

  const [rawItems, squads] = await Promise.all([
    !isAdmin && !user.squadId
      ? Promise.resolve([])
      : db.dailyActivity.findMany({
          where: {
            ...(isAdmin ? {} : { squadId: squadScope }),
            status: "SUBMITTED",
          },
          orderBy: [{ submittedAt: "asc" }, { activityDate: "desc" }],
          select: {
            id: true,
            squadId: true,
            applicationId: true,
            projectId: true,
            activityDate: true,
            weekKey: true,
            periodMonth: true,
            category: true,
            title: true,
            description: true,
            ticketRef: true,
            keyUpdate: true,
            nextWeekPlan: true,
            progressPct: true,
            status: true,
            createdById: true,
            submittedAt: true,
            approvedById: true,
            approvedAt: true,
            isSelfApproved: true,
            reviewComment: true,
            revisionCount: true,
            lastResubmittedAt: true,
            lastRevisionComment: true,
            resubmissionNote: true,
            version: true,
            squad: { select: { id: true, code: true, name: true } },
            application: { select: { id: true, code: true, name: true } },
            project: {
              select: { id: true, code: true, name: true, status: true },
            },
            createdBy: {
              select: { id: true, username: true, displayName: true, role: true },
            },
            approvedBy: {
              select: { id: true, username: true, displayName: true, role: true },
            },
            pics: {
              orderBy: { id: "asc" },
              select: {
                id: true,
                userId: true,
                user: {
                  select: {
                    id: true,
                    username: true,
                    displayName: true,
                    role: true,
                  },
                },
              },
            },
          },
        }),
    isAdmin
      ? db.squad.findMany({
          where: { isActive: true },
          orderBy: { code: "asc" },
          select: { id: true, code: true, name: true },
        })
      : Promise.resolve([]),
  ]);

  const initialItems: ActivityRecord[] = rawItems.map((a) => ({
    ...a,
    activityDate: a.activityDate.toISOString(),
    submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
    approvedAt: a.approvedAt ? a.approvedAt.toISOString() : null,
    lastResubmittedAt: a.lastResubmittedAt
      ? a.lastResubmittedAt.toISOString()
      : null,
  }));

  const scopeLabel = isAdmin
    ? "All Teams (Read-Only Audit)"
    : user.squad
      ? `${user.squad.code} · ${user.squad.name}`
      : "Unassigned Team";

  return (
    <ApprovalsQueue
      userRole={user.role}
      currentUserId={user.id}
      scopeLabel={scopeLabel}
      initialItems={initialItems}
      squads={squads}
    />
  );
}
