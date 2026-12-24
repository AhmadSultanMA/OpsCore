import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { handleApiError, requireRole } from "@/lib/rbac";

const AUDIT_LOG_SELECT = {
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
} satisfies Prisma.AuditLogSelect;

export async function GET(req: Request) {
  try {
    await requireRole(["ADMIN"], req);
    const { searchParams } = new URL(req.url);

    const q = searchParams.get("q")?.trim() || undefined;
    const entityType = searchParams.get("entityType")?.trim() || undefined;
    const squadId = searchParams.get("squadId")?.trim() || undefined;

    const rawPage = Number(searchParams.get("page") ?? "1");
    const rawLimit = Number(searchParams.get("limit") ?? "30");
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit =
      Number.isFinite(rawLimit) && rawLimit >= 1
        ? Math.min(100, Math.floor(rawLimit))
        : 30;

    const andConditions: Prisma.AuditLogWhereInput[] = [];

    if (entityType && entityType !== "ALL") {
      andConditions.push({ entityType });
    }

    if (squadId && squadId !== "ALL") {
      if (squadId === "NONE") {
        andConditions.push({ squadId: null });
      } else {
        andConditions.push({ squadId });
      }
    }

    if (q) {
      andConditions.push({
        OR: [
          { action: { contains: q, mode: "insensitive" } },
          { entityType: { contains: q, mode: "insensitive" } },
          { entityId: { contains: q, mode: "insensitive" } },
          { actor: { username: { contains: q, mode: "insensitive" } } },
          { actor: { displayName: { contains: q, mode: "insensitive" } } },
        ],
      });
    }

    const where: Prisma.AuditLogWhereInput =
      andConditions.length > 0 ? { AND: andConditions } : {};

    const [total, logs] = await Promise.all([
      db.auditLog.count({ where }),
      db.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: AUDIT_LOG_SELECT,
      }),
    ]);

    return NextResponse.json(
      {
        logs,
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
