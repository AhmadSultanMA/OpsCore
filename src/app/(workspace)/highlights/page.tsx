import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  HighlightsFeedClient,
  type HighlightFeedItem,
} from "@/components/weekly/HighlightsFeedClient";

export default async function HighlightsPage({
  searchParams,
}: {
  searchParams: Promise<{ squadId?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { user } = session;
  const query = await searchParams;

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
              Restricted to TLs &amp; Department Head
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              The Executive Highlights feed is available to TLs and the
              Department Head. You can view your team&apos;s weekly reports in
              Weekly Reports.
            </p>
            <div className="mt-4">
              <Link
                href="/weekly"
                className="text-sm font-medium text-teal-700 underline hover:text-teal-800"
              >
                Go to Weekly Reports
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isAdmin = user.role === "ADMIN";

  const [highlights, squads] = await Promise.all([
    !isAdmin && !user.squadId
      ? Promise.resolve([])
      : db.weeklyReportItem.findMany({
          where: {
            isHighlight: true,
            weeklyReport: isAdmin ? undefined : { squadId: user.squadId! },
          },
          orderBy: [
            { weeklyReport: { weekStartDate: "desc" } },
            { updatedAt: "desc" },
          ],
          select: {
            id: true,
            weeklyReportId: true,
            statusThisWeek: true,
            nextWeekPlan: true,
            highlightReason: true,
            application: {
              select: { id: true, code: true, name: true },
            },
            weeklyReport: {
              select: {
                id: true,
                weekKey: true,
                periodLabel: true,
                status: true,
                squadId: true,
                squad: {
                  select: {
                    id: true,
                    code: true,
                    name: true,
                    unit: { select: { code: true, name: true } },
                  },
                },
              },
            },
            dailyActivity: {
              select: {
                id: true,
                title: true,
                ticketRef: true,
                progressPct: true,
                isSelfApproved: true,
                pics: {
                  orderBy: { id: "asc" },
                  select: {
                    user: { select: { displayName: true } },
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

  const scopeLabel = isAdmin
    ? "All 4 Teams"
    : user.squad
      ? `${user.squad.code} · ${user.squad.name}`
      : "Unassigned Team";

  const validSquadIds = new Set(squads.map((s) => s.id));
  const rawSquadId = query.squadId?.trim();
  const initialSquadFilter =
    isAdmin && rawSquadId && validSquadIds.has(rawSquadId) ? rawSquadId : "ALL";

  return (
    <HighlightsFeedClient
      userRole={user.role}
      scopeLabel={scopeLabel}
      initialHighlights={highlights as HighlightFeedItem[]}
      squads={squads}
      initialSquadFilter={initialSquadFilter}
    />
  );
}
