import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  extractRawTokenFromRequest,
  getSession,
  revokeSessionByToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/rbac";

export async function POST(req: Request) {
  try {
    const existingSession = await getSession(req);

    let rawToken = extractRawTokenFromRequest(req);
    if (!rawToken) {
      try {
        const cookieStore = await cookies();
        rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
      } catch {
        rawToken = null;
      }
    }

    if (rawToken) {
      await revokeSessionByToken(rawToken);
    }

    if (existingSession) {
      await writeAuditLog({
        actorId: existingSession.user.id,
        entityType: "User",
        entityId: existingSession.user.id,
        action: "AUTH_LOGOUT",
        squadId: existingSession.user.squadId,
      });
    }

    const response = NextResponse.json({ ok: true }, { status: 200 });
    clearSessionCookie(response);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
