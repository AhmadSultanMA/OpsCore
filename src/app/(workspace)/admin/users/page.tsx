import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { UserTable } from "@/components/users/UserTable";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ squadId?: string; status?: string; q?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  if (session.user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Admin access required
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Only the Department Head (Admin) can manage accounts across all
              teams.
            </p>
            <div className="mt-4">
              <Link
                href={
                  session.user.role === "TEAM_LEAD"
                    ? "/team/members"
                    : "/dashboard"
                }
                className="text-sm font-medium text-teal-700 hover:text-teal-800 underline"
              >
                {session.user.role === "TEAM_LEAD"
                  ? "Go to Team Members"
                  : "Return to Dashboard"}
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const [query, users, squads] = await Promise.all([
    searchParams,
    db.user.findMany({
      orderBy: [{ role: "asc" }, { displayName: "asc" }],
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        role: true,
        squadId: true,
        mustChangePassword: true,
        isActive: true,
        squad: {
          select: { id: true, code: true, name: true },
        },
      },
    }),
    db.squad.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true },
    }),
  ]);

  const validSquadIds = new Set(squads.map((s) => s.id));
  const rawSquadId = query.squadId?.trim();
  const initialSquadFilter =
    rawSquadId === "NONE" || (rawSquadId && validSquadIds.has(rawSquadId))
      ? rawSquadId
      : "ALL";
  const rawStatus = query.status?.trim().toLowerCase();
  const initialStatusFilter: "ALL" | "ACTIVE" | "INACTIVE" =
    rawStatus === "active"
      ? "ACTIVE"
      : rawStatus === "inactive"
        ? "INACTIVE"
        : "ALL";
  const initialQuery = query.q?.trim() ?? "";

  return (
    <UserTable
      mode="admin"
      currentUserId={session.user.id}
      initialUsers={users}
      squads={squads}
      initialSquadFilter={initialSquadFilter}
      initialStatusFilter={initialStatusFilter}
      initialQuery={initialQuery}
    />
  );
}
