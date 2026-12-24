import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { weeklyReportStatusSchema } from "@/lib/validation";
import { getWibWeekInfo } from "@/lib/week";
import {
  getActiveNewRound,
  WEEKLY_REPORT_LIST_SELECT,
} from "@/lib/weekly-sync";
import {
  WeeklyListClient,
  type WeeklyReportSummary,
} from "@/components/weekly/WeeklyListClient";

export default async function WeeklyReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ squadId?: string; status?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { user } = session;
  const query = await searchParams;
  const isAdmin = user.role === "ADMIN";
  const currentWibWeekKey = getWibWeekInfo(new Date()).weekKey;

  const [rows, squads] = await Promise.all([
    !isAdmin && !user.squadId
      ? Promise.resolve([])
      : db.weeklyReport.findMany({
          where: isAdmin ? undefined : { squadId: user.squadId! },
          orderBy: [{ weekStartDate: "desc" }, { updatedAt: "desc" }],
          select: WEEKLY_REPORT_LIST_SELECT,
        }),
    isAdmin
      ? db.squad.findMany({
          where: { isActive: true },
          orderBy: { code: "asc" },
          select: { id: true, code: true, name: true },
        })
      : Promise.resolve([]),
  ]);

  const initialReports: WeeklyReportSummary[] = rows.map((r) => {
    const activeNewRound = getActiveNewRound(r.status, r.submissionCount);
    const newItemsCount =
      activeNewRound !== null
        ? r.items.filter((i) => i.addedInRound === activeNewRound).length
        : 0;

    return {
      id: r.id,
      squadId: r.squadId,
      weekKey: r.weekKey,
      periodLabel: r.periodLabel,
      status: r.status,
      executiveSummary: r.executiveSummary,
      submissionCount: r.submissionCount,
      updateNote: r.updateNote,
      itemCount: r.items.length,
      highlightCount: r.items.filter((i) => i.isHighlight).length,
      newItemsCount,
      updatedAt: r.updatedAt.toISOString(),
      squad: {
        id: r.squad.id,
        code: r.squad.code,
        name: r.squad.name,
      },
      submittedBy: r.submittedBy,
      reviewedBy: r.reviewedBy,
    };
  });

  const scopeLabel = isAdmin
    ? "All Teams"
    : user.squad
      ? `${user.squad.code} · ${user.squad.name}`
      : "Unassigned Team";

  const validSquadIds = new Set(squads.map((s) => s.id));
  const rawSquadId = query.squadId?.trim();
  const initialSquadFilter =
    isAdmin && rawSquadId && validSquadIds.has(rawSquadId) ? rawSquadId : "ALL";

  const rawStatus = query.status?.trim().toUpperCase();
  const parsedStatus = rawStatus
    ? weeklyReportStatusSchema.safeParse(rawStatus)
    : null;
  const initialStatusFilter = parsedStatus?.success ? parsedStatus.data : "ALL";

  return (
    <WeeklyListClient
      userRole={user.role}
      scopeLabel={scopeLabel}
      currentWibWeekKey={currentWibWeekKey}
      initialReports={initialReports}
      squads={squads}
      initialSquadFilter={initialSquadFilter}
      initialStatusFilter={initialStatusFilter}
    />
  );
}
