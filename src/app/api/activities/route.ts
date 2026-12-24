import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { assertSquadAccess, handleApiError, requireSession } from "@/lib/rbac";
import {
  activityCategorySchema,
  activityStatusSchema,
  createActivitySchema,
  isoDateStringSchema,
} from "@/lib/validation";
import { getWibWeekInfo, normalizeWibDate } from "@/lib/week";

const DAILY_ACTIVITY_SELECT = {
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
  updatedById: true,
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
  createdAt: true,
  updatedAt: true,
  squad: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  application: {
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
    },
  },
  project: {
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
    },
  },
  createdBy: {
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
    },
  },
  updatedBy: {
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
    },
  },
  approvedBy: {
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
    },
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
          isActive: true,
        },
      },
    },
  },
  weeklyReportItem: {
    select: {
      id: true,
      weeklyReportId: true,
      isHighlight: true,
      weeklyReport: {
        select: {
          id: true,
          weekKey: true,
          status: true,
        },
      },
    },
  },
} satisfies Prisma.DailyActivitySelect;

export async function GET(req: Request) {
  try {
    const { user } = await requireSession(req);
    const { searchParams } = new URL(req.url);

    const requestedSquadId = searchParams.get("squadId")?.trim() || undefined;
    const appId = searchParams.get("appId")?.trim() || undefined;
    const projectIdParam = searchParams.get("projectId")?.trim() || undefined;
    const picId = searchParams.get("picId")?.trim() || undefined;
    const createdById = searchParams.get("createdById")?.trim() || undefined;
    const weekKey = searchParams.get("weekKey")?.trim() || undefined;
    const categoryParam = searchParams.get("category")?.trim() || undefined;
    const statusParam = searchParams.get("status")?.trim() || undefined;
    const dateFromParam = searchParams.get("dateFrom")?.trim() || undefined;
    const dateToParam = searchParams.get("dateTo")?.trim() || undefined;
    const q = searchParams.get("q")?.trim() || undefined;

    const rawPage = Number(searchParams.get("page") ?? "1");
    const rawLimit = Number(searchParams.get("limit") ?? "25");
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit =
      Number.isFinite(rawLimit) && rawLimit >= 1
        ? Math.min(100, Math.floor(rawLimit))
        : 25;

    let effectiveSquadId = requestedSquadId;
    if (user.role !== "ADMIN") {
      if (requestedSquadId) {
        assertSquadAccess(user, requestedSquadId);
      }
      if (!user.squadId) {
        return NextResponse.json(
          {
            activities: [],
            pagination: { page, limit, total: 0, totalPages: 1 },
          },
          { status: 200 }
        );
      }
      effectiveSquadId = user.squadId;
    }

    const andConditions: Prisma.DailyActivityWhereInput[] = [];

    if (effectiveSquadId) {
      andConditions.push({ squadId: effectiveSquadId });
    }

    if (appId) {
      if (appId === "NONE" || appId === "GENERAL") {
        andConditions.push({ applicationId: null });
      } else {
        andConditions.push({ applicationId: appId });
      }
    }

    if (projectIdParam) {
      if (projectIdParam === "NONE" || projectIdParam === "GENERAL") {
        andConditions.push({ projectId: null });
      } else {
        andConditions.push({ projectId: projectIdParam });
      }
    }

    if (picId) {
      andConditions.push({
        pics: { some: { userId: picId } },
      });
    }

    if (createdById) {
      andConditions.push({ createdById });
    }

    if (weekKey) {
      andConditions.push({ weekKey });
    }

    if (categoryParam) {
      const parsed = activityCategorySchema.safeParse(categoryParam);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid category filter" },
          { status: 400 }
        );
      }
      andConditions.push({ category: parsed.data });
    }

    if (statusParam) {
      const parsed = activityStatusSchema.safeParse(statusParam);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid status filter" },
          { status: 400 }
        );
      }
      andConditions.push({ status: parsed.data });
    }

    if (dateFromParam) {
      const parsed = isoDateStringSchema.safeParse(dateFromParam);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid dateFrom format (expected YYYY-MM-DD)" },
          { status: 400 }
        );
      }
      andConditions.push({
        activityDate: { gte: normalizeWibDate(parsed.data) },
      });
    }

    if (dateToParam) {
      const parsed = isoDateStringSchema.safeParse(dateToParam);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid dateTo format (expected YYYY-MM-DD)" },
          { status: 400 }
        );
      }
      andConditions.push({
        activityDate: { lte: normalizeWibDate(parsed.data) },
      });
    }

    if (q) {
      andConditions.push({
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
          { ticketRef: { contains: q, mode: "insensitive" } },
          { keyUpdate: { contains: q, mode: "insensitive" } },
          { nextWeekPlan: { contains: q, mode: "insensitive" } },
          { application: { code: { contains: q, mode: "insensitive" } } },
          { application: { name: { contains: q, mode: "insensitive" } } },
          { project: { code: { contains: q, mode: "insensitive" } } },
          { project: { name: { contains: q, mode: "insensitive" } } },
        ],
      });
    }

    const where: Prisma.DailyActivityWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const [total, activities] = await Promise.all([
      db.dailyActivity.count({ where }),
      db.dailyActivity.findMany({
        where,
        orderBy: [{ activityDate: "desc" }, { updatedAt: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
        select: DAILY_ACTIVITY_SELECT,
      }),
    ]);

    return NextResponse.json(
      {
        activities,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    const { user } = await requireSession(req);

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const payload = createActivitySchema.parse(rawBody);

    let targetSquadId: string | null = null;
    if (user.role === "ADMIN") {
      if (!payload.squadId) {
        return NextResponse.json(
          { error: "Squad selection is required when creating an activity as Admin" },
          { status: 400 }
        );
      }
      const squad = await db.squad.findUnique({
        where: { id: payload.squadId },
        select: { id: true, isActive: true },
      });
      if (!squad || !squad.isActive) {
        return NextResponse.json(
          { error: "Selected squad does not exist or is inactive" },
          { status: 400 }
        );
      }
      targetSquadId = squad.id;
    } else {
      if (payload.squadId) {
        assertSquadAccess(user, payload.squadId);
      }
      if (!user.squadId) {
        return NextResponse.json(
          { error: "Your account is not assigned to an active squad" },
          { status: 400 }
        );
      }
      targetSquadId = user.squadId;
    }

    const uniquePicIds = Array.from(new Set(payload.picIds));
    const validPics = await db.user.findMany({
      where: {
        id: { in: uniquePicIds },
        squadId: targetSquadId,
        isActive: true,
      },
      select: { id: true },
    });

    if (validPics.length !== uniquePicIds.length) {
      return NextResponse.json(
        { error: "All selected PICs must be active members of the squad" },
        { status: 400 }
      );
    }

    const applicationId = payload.applicationId ?? null;
    const projectId = payload.projectId ?? null;

    if (projectId && !applicationId) {
      return NextResponse.json(
        {
          error:
            "A linked application is required when selecting a project/phase",
        },
        { status: 400 }
      );
    }

    if (applicationId) {
      const app = await db.application.findUnique({
        where: { id: applicationId },
        select: {
          id: true,
          squadId: true,
          status: true,
          archivedAt: true,
        },
      });
      if (
        !app ||
        app.squadId !== targetSquadId ||
        app.archivedAt !== null ||
        app.status === "ARCHIVED"
      ) {
        return NextResponse.json(
          {
            error:
              "Linked application must be an active application belonging to the same squad",
          },
          { status: 400 }
        );
      }
    }

    if (projectId) {
      const proj = await db.appProject.findUnique({
        where: { id: projectId },
        select: {
          id: true,
          applicationId: true,
          squadId: true,
          archivedAt: true,
        },
      });
      if (!proj) {
        return NextResponse.json(
          { error: "Selected project does not exist" },
          { status: 400 }
        );
      }
      if (proj.squadId !== targetSquadId) {
        return NextResponse.json(
          { error: "Forbidden: project belongs to another team" },
          { status: 403 }
        );
      }
      if (proj.applicationId !== applicationId || proj.archivedAt !== null) {
        return NextResponse.json(
          {
            error:
              "Selected project must be an active project belonging to the selected application",
          },
          { status: 400 }
        );
      }
    }

    const weekInfo = getWibWeekInfo(payload.activityDate);
    const isSubmitted = payload.status === "SUBMITTED";

    const created = await db.$transaction(async (tx) => {
      const activity = await tx.dailyActivity.create({
        data: {
          squadId: targetSquadId!,
          applicationId,
          projectId,
          activityDate: weekInfo.activityDate,
          weekKey: weekInfo.weekKey,
          periodMonth: weekInfo.periodMonth,
          category: payload.category,
          title: payload.title,
          description: payload.description,
          ticketRef: payload.ticketRef ?? null,
          keyUpdate: payload.keyUpdate ?? null,
          nextWeekPlan: payload.nextWeekPlan ?? null,
          progressPct: payload.progressPct,
          status: payload.status,
          createdById: user.id,
          updatedById: user.id,
          submittedAt: isSubmitted ? new Date() : null,
          pics: {
            create: uniquePicIds.map((uid) => ({ userId: uid })),
          },
        },
        select: DAILY_ACTIVITY_SELECT,
      });

      await writeAuditLog(
        {
          actorId: user.id,
          entityType: "DailyActivity",
          entityId: activity.id,
          action: isSubmitted
            ? "ACTIVITY_CREATED_AND_SUBMITTED"
            : "ACTIVITY_CREATED",
          squadId: activity.squadId,
          metadata: {
            weekKey: activity.weekKey,
            category: activity.category,
            status: activity.status,
            picIds: uniquePicIds,
            progressPct: activity.progressPct,
          },
        },
        tx
      );

      return activity;
    });

    return NextResponse.json({ activity: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
