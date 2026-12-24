import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handleApiError, requireSession } from "@/lib/rbac";

export async function GET(req: Request) {
  try {
    const { user } = await requireSession(req);

    if (user.role === "ADMIN") {
      const units = await db.departmentUnit.findMany({
        orderBy: { code: "asc" },
        select: {
          id: true,
          code: true,
          name: true,
          squads: {
            orderBy: { code: "asc" },
            select: {
              id: true,
              code: true,
              name: true,
              isActive: true,
              teamLeadId: true,
              teamLead: {
                select: {
                  id: true,
                  username: true,
                  displayName: true,
                  isActive: true,
                },
              },
            },
          },
        },
      });
      return NextResponse.json({ units }, { status: 200 });
    }

    if (!user.squadId) {
      return NextResponse.json({ units: [] }, { status: 200 });
    }

    const units = await db.departmentUnit.findMany({
      where: {
        squads: { some: { id: user.squadId } },
      },
      orderBy: { code: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        squads: {
          where: { id: user.squadId },
          select: {
            id: true,
            code: true,
            name: true,
            isActive: true,
            teamLeadId: true,
            teamLead: {
              select: {
                id: true,
                username: true,
                displayName: true,
                isActive: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ units }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
