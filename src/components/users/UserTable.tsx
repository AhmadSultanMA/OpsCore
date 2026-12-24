"use client";

import { useEffect, useMemo, useState } from "react";
import {
  KeyRound,
  Pencil,
  Search,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from "lucide-react";
import type { Role } from "@prisma/client";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { UserFormModal } from "./UserFormModal";
import { ResetPasswordModal } from "./ResetPasswordModal";

export interface SquadOption {
  id: string;
  code: string;
  name: string;
}

export interface UserRecord {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  role: Role;
  squadId: string | null;
  mustChangePassword: boolean;
  isActive: boolean;
  squad: SquadOption | null;
}

export interface UserTableProps {
  mode: "admin" | "team_lead";
  currentUserId: string;
  initialUsers: UserRecord[];
  squads: SquadOption[];
  ownSquad?: SquadOption | null;
  initialSquadFilter?: string;
  initialStatusFilter?: "ALL" | "ACTIVE" | "INACTIVE";
  initialQuery?: string;
}

const ROLE_BADGE: Record<Role, { label: string; variant: BadgeVariant }> = {
  ADMIN: { label: "Admin", variant: "primary" },
  TEAM_LEAD: { label: "Team Lead", variant: "info" },
  OFFICER: { label: "Officer", variant: "neutral" },
};

export function UserTable({
  mode,
  currentUserId,
  initialUsers,
  squads,
  ownSquad,
  initialSquadFilter = "ALL",
  initialStatusFilter = "ALL",
  initialQuery = "",
}: UserTableProps) {
  const { toast } = useToast();
  const [users, setUsers] = useState<UserRecord[]>(initialUsers);
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [squadFilter, setSquadFilter] = useState(
    mode === "admin" ? initialSquadFilter : "ALL"
  );
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">(
    initialStatusFilter
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 260);
    return () => clearTimeout(timer);
  }, [query]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [resetTarget, setResetTarget] = useState<UserRecord | null>(null);
  const [toggleTarget, setToggleTarget] = useState<UserRecord | null>(null);
  const [toggling, setToggling] = useState(false);

  const activeAdminCount = useMemo(
    () => users.filter((u) => u.role === "ADMIN" && u.isActive).length,
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (q) {
        const hay = `${u.username} ${u.displayName} ${u.email ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (mode === "admin" && squadFilter !== "ALL") {
        if (squadFilter === "NONE" ? u.squadId !== null : u.squadId !== squadFilter) {
          return false;
        }
      }
      if (mode === "admin" && roleFilter !== "ALL" && u.role !== roleFilter) {
        return false;
      }
      if (statusFilter === "ACTIVE" && !u.isActive) return false;
      if (statusFilter === "INACTIVE" && u.isActive) return false;
      return true;
    });
  }, [users, debouncedQuery, mode, squadFilter, roleFilter, statusFilter]);

  function canRowBeManaged(target: UserRecord): boolean {
    if (mode === "admin") return true;
    return target.role === "OFFICER" && target.squadId === ownSquad?.id;
  }

  function handleSaved(saved: UserRecord, isNew: boolean) {
    setUsers((prev) =>
      isNew
        ? [...prev, saved].sort((a, b) => a.displayName.localeCompare(b.displayName))
        : prev.map((u) => (u.id === saved.id ? saved : u))
    );
    toast({
      variant: "success",
      title: isNew ? "Account created" : "Account updated",
      description: `${saved.displayName} (@${saved.username}) saved successfully.`,
    });
  }

  function handleResetComplete(userId: string) {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId ? { ...u, mustChangePassword: true } : u
      )
    );
    toast({
      variant: "success",
      title: "Password reset",
      description:
        "Temporary password saved and active sessions have been revoked.",
    });
  }

  async function handleConfirmToggleActive() {
    if (!toggleTarget) return;
    const nextActive = !toggleTarget.isActive;
    setToggling(true);

    try {
      const res = await fetch(`/api/users/${toggleTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Action blocked",
          description: data.error ?? "Unable to update account status.",
        });
        return;
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === toggleTarget.id ? data.user : u))
      );
      toast({
        variant: "success",
        title: nextActive ? "Account reactivated" : "Account deactivated",
        description: nextActive
          ? `${toggleTarget.displayName} can now sign in again.`
          : `${toggleTarget.displayName} has been signed out and deactivated.`,
      });
      setToggleTarget(null);
    } catch {
      toast({
        variant: "error",
        title: "Network error",
        description: "Could not reach the server. Please try again.",
      });
    } finally {
      setToggling(false);
    }
  }

  const activeCount = users.filter((u) => u.isActive).length;
  const inactiveCount = users.length - activeCount;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
            {mode === "admin"
              ? "User & Team Accounts"
              : `${ownSquad?.code ?? "Team"} Members`}
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
            {activeCount} active · {inactiveCount} deactivated
            {mode === "team_lead" && ownSquad ? ` · ${ownSquad.name}` : ""}
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => {
            setEditingUser(null);
            setFormOpen(true);
          }}
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>{mode === "admin" ? "New Account" : "Add Officer"}</span>
        </Button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, username, or email..."
            aria-label="Search accounts"
            className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
          />
        </div>

        {mode === "admin" && (
          <>
            <select
              aria-label="Filter by team"
              value={squadFilter}
              onChange={(e) => setSquadFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700"
            >
              <option value="ALL">All Teams</option>
              <option value="NONE">Dept Head (No Team)</option>
              {squads.map((sq) => (
                <option key={sq.id} value={sq.id}>
                  {sq.code} — {sq.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700"
            >
              <option value="ALL">All Roles</option>
              <option value="ADMIN">Admin</option>
              <option value="TEAM_LEAD">TL</option>
              <option value="OFFICER">Officer</option>
            </select>
          </>
        )}

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
          }
          className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-teal-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active Only</option>
          <option value="INACTIVE">Deactivated Only</option>
        </select>

        {(query ||
          squadFilter !== "ALL" ||
          roleFilter !== "ALL" ||
          statusFilter !== "ALL") && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuery("");
              setSquadFilter("ALL");
              setRoleFilter("ALL");
              setStatusFilter("ALL");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Table */}
      {filteredUsers.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title="No matching accounts"
          description="Try clearing your search or status filter, or create a new account."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery("");
                setSquadFilter("ALL");
                setRoleFilter("ALL");
                setStatusFilter("ALL");
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredUsers.map((row) => {
                const roleBadge = ROLE_BADGE[row.role];
                const manageable = canRowBeManaged(row);
                const isSoleAdmin =
                  row.role === "ADMIN" && row.isActive && activeAdminCount <= 1;

                return (
                  <tr
                    key={row.id}
                    className={`transition-colors ${
                      row.isActive
                        ? "hover:bg-slate-50/80"
                        : "bg-slate-50/70 text-slate-500"
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-medium ${
                            row.isActive ? "text-slate-900" : "text-slate-600"
                          }`}
                        >
                          {row.displayName}
                        </span>
                        {row.id === currentUserId && (
                          <Badge variant="neutral" size="sm">
                            You
                          </Badge>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span className="font-mono">@{row.username}</span>
                        {row.email && <span>· {row.email}</span>}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <Badge variant={roleBadge.variant} size="md">
                        {roleBadge.label}
                      </Badge>
                    </td>

                    <td className="px-4 py-3">
                      {row.role === "ADMIN" ? (
                        <span className="text-xs font-medium text-slate-600">
                          All Teams
                        </span>
                      ) : row.squad ? (
                        <div>
                          <span className="font-mono text-xs font-semibold text-slate-800">
                            {row.squad.code}
                          </span>
                          <p className="text-xs text-slate-500 truncate max-w-[220px]">
                            {row.squad.name}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Unassigned</span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {row.isActive ? (
                          <Badge variant="success" size="sm">
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="danger" size="sm">
                            Deactivated
                          </Badge>
                        )}
                        {row.mustChangePassword && (
                          <Badge variant="warning" size="sm">
                            Must Change Password
                          </Badge>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {manageable ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingUser(row);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setResetTarget(row)}
                          >
                            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reset PW</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isSoleAdmin}
                            title={
                              isSoleAdmin
                                ? "Cannot deactivate the sole active Admin"
                                : undefined
                            }
                            className={
                              row.isActive
                                ? "text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                                : "text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                            }
                            onClick={() => setToggleTarget(row)}
                          >
                            {row.isActive ? (
                              <>
                                <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Deactivate</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Reactivate</span>
                              </>
                            )}
                          </Button>
                        </div>
                      ) : (
                        <div className="text-right text-xs text-slate-400">
                          {row.id === currentUserId
                            ? "Squad Team Lead"
                            : "Managed by Admin"}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <UserFormModal
        open={formOpen}
        mode={mode}
        user={editingUser}
        squads={squads}
        ownSquad={ownSquad}
        onClose={() => setFormOpen(false)}
        onSaved={handleSaved}
      />

      <ResetPasswordModal
        open={Boolean(resetTarget)}
        user={resetTarget}
        onClose={() => setResetTarget(null)}
        onResetComplete={handleResetComplete}
      />

      <Modal
        open={Boolean(toggleTarget)}
        onClose={() => !toggling && setToggleTarget(null)}
        title={
          toggleTarget?.isActive
            ? `Deactivate ${toggleTarget.displayName}?`
            : `Reactivate ${toggleTarget?.displayName ?? ""}?`
        }
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setToggleTarget(null)}
              disabled={toggling}
            >
              Cancel
            </Button>
            <Button
              variant={toggleTarget?.isActive ? "danger" : "primary"}
              loading={toggling}
              onClick={handleConfirmToggleActive}
            >
              {toggleTarget?.isActive ? "Deactivate Account" : "Reactivate Account"}
            </Button>
          </>
        }
      >
        {toggleTarget?.isActive ? (
          <p className="text-sm text-slate-700 leading-relaxed">
            Deactivating{" "}
            <span className="font-mono font-medium text-slate-900">
              @{toggleTarget.username}
            </span>{" "}
            will immediately sign them out of all active sessions and prevent
            future logins. Historical activity logs and audit records will remain
            intact.
          </p>
        ) : (
          <p className="text-sm text-slate-700 leading-relaxed">
            Reactivating{" "}
            <span className="font-mono font-medium text-slate-900">
              @{toggleTarget?.username}
            </span>{" "}
            will restore sign-in access to their assigned squad immediately.
          </p>
        )}
      </Modal>
    </div>
  );
}
