import { NextResponse } from "next/server";
import { ZodError } from "zod";
import type { Role } from "@prisma/client";
import { getSession, type ActiveSession, type SessionUser } from "./auth";

export class AuthError extends Error {
  readonly status: 401 | 403;

  constructor(message: string, status: 401 | 403) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

function unwrapUser(actor: ActiveSession | SessionUser): SessionUser {
  return "user" in actor ? actor.user : actor;
}

export interface RequireSessionOptions {
  allowMustChangePassword?: boolean;
}

export async function requireSession(
  req?: Request,
  options?: RequireSessionOptions
): Promise<ActiveSession> {
  const session = await getSession(req);
  if (!session) {
    throw new AuthError("Authentication required", 401);
  }
  if (session.user.mustChangePassword && !options?.allowMustChangePassword) {
    throw new AuthError(
      "Password change required before accessing workspace resources",
      403
    );
  }
  return session;
}

export async function requireRole(
  allowedRoles: readonly Role[],
  req?: Request
): Promise<ActiveSession>;
export function requireRole(
  actor: ActiveSession | SessionUser,
  allowedRoles: readonly Role[]
): SessionUser;
export function requireRole(
  first: readonly Role[] | ActiveSession | SessionUser,
  second?: Request | readonly Role[]
): Promise<ActiveSession> | SessionUser {
  if (Array.isArray(first)) {
    const allowedRoles = first as readonly Role[];
    const req = second as Request | undefined;
    return requireSession(req).then((session) => {
      if (!allowedRoles.includes(session.user.role)) {
        throw new AuthError("Forbidden: insufficient role privileges", 403);
      }
      return session;
    });
  }

  const user = unwrapUser(first as ActiveSession | SessionUser);
  const allowedRoles = second as readonly Role[];
  if (!allowedRoles.includes(user.role)) {
    throw new AuthError("Forbidden: insufficient role privileges", 403);
  }
  return user;
}

export function assertSquadAccess(
  actor: ActiveSession | SessionUser,
  targetSquadId: string | null | undefined
): void {
  const user = unwrapUser(actor);
  if (user.role === "ADMIN") return;

  if (!targetSquadId || !user.squadId || user.squadId !== targetSquadId) {
    throw new AuthError("Forbidden: cross-squad access denied", 403);
  }
}

export interface ApplicationAccessTarget {
  squadId: string;
  ownerTeamLeadId: string;
  sme1Id: string | null;
  sme2Id: string | null;
  editors?: ReadonlyArray<{ userId: string }>;
}

export function canManageApplicationAccess(
  actor: ActiveSession | SessionUser,
  app: Pick<ApplicationAccessTarget, "squadId" | "ownerTeamLeadId">
): boolean {
  const user = unwrapUser(actor);
  if (!user.isActive) return false;
  if (user.role === "ADMIN") return true;
  if (
    user.role === "TEAM_LEAD" &&
    Boolean(user.squadId) &&
    user.squadId === app.squadId
  ) {
    return true;
  }
  return false;
}

export function canEditApplication(
  actor: ActiveSession | SessionUser,
  app: ApplicationAccessTarget
): boolean {
  const user = unwrapUser(actor);
  if (!user.isActive) return false;
  if (canManageApplicationAccess(user, app)) return true;
  if (!user.squadId || user.squadId !== app.squadId) return false;

  if (app.sme1Id === user.id || app.sme2Id === user.id) return true;
  if (app.editors?.some((editor) => editor.userId === user.id)) return true;

  return false;
}

export interface TargetUserScope {
  id?: string;
  role: Role;
  squadId: string | null;
}

/**
 * Hierarchy enforcement:
 * - ADMIN: full user management across roles and squads
 * - TEAM_LEAD: strictly OFFICER accounts inside their own squadId
 * - OFFICER: zero user-management privileges
 */
export function canManageTargetUser(
  actor: ActiveSession | SessionUser,
  target: TargetUserScope
): boolean {
  const user = unwrapUser(actor);
  if (!user.isActive) return false;
  if (user.role === "ADMIN") return true;

  if (user.role === "TEAM_LEAD") {
    return (
      target.role === "OFFICER" &&
      Boolean(user.squadId) &&
      target.squadId === user.squadId
    );
  }

  return false;
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: error.issues[0]?.message ?? "Validation failed",
        issues: error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 }
    );
  }
  console.error("Unhandled API error:", error);
  return NextResponse.json(
    { error: "Internal server error" },
    { status: 500 }
  );
}
