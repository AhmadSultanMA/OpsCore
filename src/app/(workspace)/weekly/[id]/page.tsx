import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { WEEKLY_REPORT_DETAIL_SELECT } from "@/lib/weekly-sync";
import {
  WeeklyReportDetailClient,
  type WeeklyReportDetailData,
} from "@/components/weekly/WeeklyReportDetailClient";

export default async function WeeklyReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const { user } = session;

  const report = await db.weeklyReport.findUnique({
    where: { id },
    select: WEEKLY_REPORT_DETAIL_SELECT,
  });

  if (!report) {
    notFound();
  }

  if (user.role !== "ADMIN" && user.squadId !== report.squadId) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Cross-squad access denied
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              This weekly report belongs to another squad and cannot be viewed
              from your account.
            </p>
            <div className="mt-4">
              <Link
                href="/weekly"
                className="text-sm font-medium text-teal-700 underline hover:text-teal-800"
              >
                Back to Weekly Reports
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const initialReport: WeeklyReportDetailData = {
    id: report.id,
    squadId: report.squadId,
    weekKey: report.weekKey,
    periodLabel: report.periodLabel,
    weekStartDate: report.weekStartDate.toISOString(),
    weekEndDate: report.weekEndDate.toISOString(),
    status: report.status,
    executiveSummary: report.executiveSummary,
    submittedAt: report.submittedAt ? report.submittedAt.toISOString() : null,
    reviewedAt: report.reviewedAt ? report.reviewedAt.toISOString() : null,
    reviewComment: report.reviewComment,
    submissionCount: report.submissionCount,
    previousSubmittedAt: report.previousSubmittedAt
      ? report.previousSubmittedAt.toISOString()
      : null,
    updateNote: report.updateNote,
    version: report.version,
    squad: {
      id: report.squad.id,
      code: report.squad.code,
      name: report.squad.name,
      unit: {
        code: report.squad.unit.code,
        name: report.squad.unit.name,
      },
    },
    submittedBy: report.submittedBy,
    reviewedBy: report.reviewedBy,
    items: report.items.map((item) => ({
      id: item.id,
      weeklyReportId: item.weeklyReportId,
      dailyActivityId: item.dailyActivityId,
      applicationId: item.applicationId,
      progressFromLastWeek: item.progressFromLastWeek,
      statusThisWeek: item.statusThisWeek,
      nextWeekPlan: item.nextWeekPlan,
      isHighlight: item.isHighlight,
      highlightReason: item.highlightReason,
      addedInRound: item.addedInRound,
      sortOrder: item.sortOrder,
      application: item.application,
      dailyActivity: item.dailyActivity
        ? {
            ...item.dailyActivity,
            activityDate: item.dailyActivity.activityDate.toISOString(),
          }
        : null,
    })),
  };

  const isOwnSquadTl =
    user.role === "TEAM_LEAD" && user.squadId === report.squadId;

  return (
    <WeeklyReportDetailClient
      userRole={user.role}
      isOwnSquadTl={isOwnSquadTl}
      initialReport={initialReport}
    />
  );
}
