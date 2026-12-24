import { Prisma } from "@prisma/client";

export const WEEKLY_REPORT_LIST_SELECT = {
  id: true,
  squadId: true,
  weekKey: true,
  periodLabel: true,
  weekStartDate: true,
  weekEndDate: true,
  status: true,
  executiveSummary: true,
  submittedById: true,
  submittedAt: true,
  reviewedById: true,
  reviewedAt: true,
  reviewComment: true,
  submissionCount: true,
  previousSubmittedAt: true,
  updateNote: true,
  version: true,
  createdAt: true,
  updatedAt: true,
  squad: {
    select: {
      id: true,
      code: true,
      name: true,
      unit: {
        select: { id: true, code: true, name: true },
      },
    },
  },
  submittedBy: {
    select: { id: true, username: true, displayName: true },
  },
  reviewedBy: {
    select: { id: true, username: true, displayName: true },
  },
  items: {
    select: {
      id: true,
      isHighlight: true,
      addedInRound: true,
    },
  },
} satisfies Prisma.WeeklyReportSelect;

export const WEEKLY_REPORT_ITEM_SELECT = {
  id: true,
  weeklyReportId: true,
  dailyActivityId: true,
  applicationId: true,
  progressFromLastWeek: true,
  statusThisWeek: true,
  nextWeekPlan: true,
  isHighlight: true,
  highlightReason: true,
  addedInRound: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
  application: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  dailyActivity: {
    select: {
      id: true,
      activityDate: true,
      weekKey: true,
      category: true,
      title: true,
      description: true,
      ticketRef: true,
      keyUpdate: true,
      nextWeekPlan: true,
      progressPct: true,
      status: true,
      isSelfApproved: true,
      project: {
        select: {
          id: true,
          code: true,
          name: true,
          status: true,
        },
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
  },
} satisfies Prisma.WeeklyReportItemSelect;

export const WEEKLY_REPORT_DETAIL_SELECT = {
  id: true,
  squadId: true,
  weekKey: true,
  periodLabel: true,
  weekStartDate: true,
  weekEndDate: true,
  status: true,
  executiveSummary: true,
  submittedById: true,
  submittedAt: true,
  reviewedById: true,
  reviewedAt: true,
  reviewComment: true,
  submissionCount: true,
  previousSubmittedAt: true,
  updateNote: true,
  version: true,
  createdAt: true,
  updatedAt: true,
  squad: {
    select: {
      id: true,
      code: true,
      name: true,
      unit: {
        select: { id: true, code: true, name: true },
      },
    },
  },
  submittedBy: {
    select: { id: true, username: true, displayName: true },
  },
  reviewedBy: {
    select: { id: true, username: true, displayName: true },
  },
  items: {
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: WEEKLY_REPORT_ITEM_SELECT,
  },
} satisfies Prisma.WeeklyReportSelect;

/**
 * Idempotent daily-to-weekly rollup sync executed inside a Prisma transaction:
 * - Pulls every APPROVED DailyActivity (including TL isSelfApproved=true) for (squadId, weekKey)
 * - Enforces 1 rollup item per DailyActivity regardless of multi-PIC count
 * - Preserves existing narrative fields and isHighlight/highlightReason on already-synced items
 * - Prunes items whose linked DailyActivity is no longer APPROVED
 */
export function getActiveNewRound(
  status: "DRAFT" | "SUBMITTED" | "APPROVED" | "REVISION_REQUESTED",
  submissionCount: number
): number | null {
  if (status === "DRAFT" || status === "REVISION_REQUESTED") {
    return submissionCount >= 1 ? submissionCount + 1 : null;
  }
  return submissionCount > 1 ? submissionCount : null;
}

export async function syncWeeklyReportItems(
  tx: Prisma.TransactionClient,
  reportId: string
): Promise<{ added: number; removed: number; total: number }> {
  const report = await tx.weeklyReport.findUniqueOrThrow({
    where: { id: reportId },
    select: {
      id: true,
      squadId: true,
      weekKey: true,
      submissionCount: true,
    },
  });

  const targetRound = report.submissionCount + 1;

  const approvedActivities = await tx.dailyActivity.findMany({
    where: {
      squadId: report.squadId,
      weekKey: report.weekKey,
      status: "APPROVED",
    },
    orderBy: [{ activityDate: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      applicationId: true,
      title: true,
      keyUpdate: true,
      nextWeekPlan: true,
    },
  });

  const approvedIds = new Set(approvedActivities.map((a) => a.id));

  const existingItems = await tx.weeklyReportItem.findMany({
    where: { weeklyReportId: report.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      dailyActivityId: true,
      sortOrder: true,
    },
  });

  const toDeleteIds = existingItems
    .filter(
      (item) => !item.dailyActivityId || !approvedIds.has(item.dailyActivityId)
    )
    .map((item) => item.id);

  if (toDeleteIds.length > 0) {
    await tx.weeklyReportItem.deleteMany({
      where: { id: { in: toDeleteIds } },
    });
  }

  const survivingActivityIds = new Set(
    existingItems
      .filter(
        (item) =>
          item.dailyActivityId && approvedIds.has(item.dailyActivityId)
      )
      .map((item) => item.dailyActivityId!)
  );

  let maxSortOrder = existingItems.reduce(
    (max, item) => Math.max(max, item.sortOrder),
    -1
  );
  let added = 0;

  for (const act of approvedActivities) {
    if (survivingActivityIds.has(act.id)) continue;

    // Defensive check against unique dailyActivityId constraint
    const elsewhere = await tx.weeklyReportItem.findUnique({
      where: { dailyActivityId: act.id },
      select: { id: true, weeklyReportId: true },
    });
    if (elsewhere && elsewhere.weeklyReportId !== report.id) {
      continue;
    }

    maxSortOrder += 1;
    await tx.weeklyReportItem.create({
      data: {
        weeklyReportId: report.id,
        dailyActivityId: act.id,
        applicationId: act.applicationId,
        statusThisWeek: act.keyUpdate ?? act.title,
        nextWeekPlan: act.nextWeekPlan ?? null,
        isHighlight: false,
        highlightReason: null,
        addedInRound: targetRound,
        sortOrder: maxSortOrder,
      },
    });
    added += 1;
  }

  const total = await tx.weeklyReportItem.count({
    where: { weeklyReportId: report.id },
  });

  return {
    added,
    removed: toDeleteIds.length,
    total,
  };
}
