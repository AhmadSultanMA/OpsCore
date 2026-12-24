import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  createSession,
  DUMMY_BCRYPT_HASH,
  setSessionCookie,
  verifyPassword,
  type SessionUser,
} from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import {
  checkLoginRateLimit,
  clearLoginFailures,
  getClientIp,
  recordLoginFailure,
} from "@/lib/rate-limit";
import { handleApiError } from "@/lib/rbac";
import { loginSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    const { username, password } = loginSchema.parse(rawBody);
    const ip = getClientIp(req);

    const rateStatus = checkLoginRateLimit(ip, username);
    if (!rateStatus.allowed) {
      return NextResponse.json(
        {
          error: "Too many failed login attempts. Please try again later.",
          retryAfterSeconds: rateStatus.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateStatus.retryAfterSeconds) },
        }
      );
    }

    const user = await db.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        passwordHash: true,
        role: true,
        squadId: true,
        mustChangePassword: true,
        isActive: true,
        squad: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
    });

    const passwordMatches = await verifyPassword(
      password,
      user ? user.passwordHash : DUMMY_BCRYPT_HASH
    );

    if (!user || !passwordMatches || !user.isActive) {
      recordLoginFailure(ip, username);
      return NextResponse.json(
        { error: "Invalid username or password" },
        { status: 401 }
      );
    }

    clearLoginFailures(ip, username);

    const { rawToken, expiresAt } = await createSession(user.id);

    await writeAuditLog({
      actorId: user.id,
      entityType: "User",
      entityId: user.id,
      action: "AUTH_LOGIN",
      squadId: user.squadId,
      metadata: { ip },
    });

    const safeUser: SessionUser = {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      role: user.role,
      squadId: user.squadId,
      squad: user.squad,
      mustChangePassword: user.mustChangePassword,
      isActive: user.isActive,
    };

    const response = NextResponse.json({ user: safeUser }, { status: 200 });
    setSessionCookie(response, rawToken, expiresAt);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
