import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { UserTable } from "@/components/users/UserTable";

export default async function TeamMembersPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (session.user.role !== "TEAM_LEAD" || !session.user.squadId) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Team Lead access required
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {session.user.role === "ADMIN"
                ? "Use the Admin Users console to manage Team Leads and Officers across all squads."
                : "Only Squad Team Leads can manage Officer accounts for their squad."}
            </p>
            <div className="mt-4">
              <Link
                href={
                  session.user.role === "ADMIN" ? "/admin/users" : "/dashboard"
                }
                className="text-sm font-medium text-teal-700 hover:text-teal-800 underline"
              >
                {session.user.role === "ADMIN"
                  ? "Open Admin Users Console"
                  : "Return to Dashboard"}
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const [users, ownSquad] = await Promise.all([
    db.user.findMany({
      where: { squadId: session.user.squadId },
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
    db.squad.findUnique({
      where: { id: session.user.squadId },
      select: { id: true, code: true, name: true },
    }),
  ]);

  return (
    <UserTable
      mode="team_lead"
      currentUserId={session.user.id}
      initialUsers={users}
      squads={ownSquad ? [ownSquad] : []}
      ownSquad={ownSquad}
    />
  );
}
