import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleApiError, requireSession } from "@/lib/rbac";

export async function GET(req: Request) {
  try {
    const { user } = await requireSession(req);
    const { searchParams } = new URL(req.url);
    const unitId = searchParams.get("unitId")?.trim() || undefined;

    if (user.role !== "ADMIN" && !user.squadId) {
      return NextResponse.json({ squads: [] }, { status: 200 });
    }

    const squads = await db.squad.findMany({
      where:
        user.role === "ADMIN"
          ? unitId
            ? { unitId }
            : undefined
          : { id: user.squadId! },
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        unitId: true,
        isActive: true,
        teamLeadId: true,
        unit: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
        teamLead: {
          select: {
            id: true,
            username: true,
            displayName: true,
            isActive: true,
          },
        },
        _count: {
          select: {
            members: true,
            applications: true,
          },
        },
      },
    });

    return NextResponse.json({ squads }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
