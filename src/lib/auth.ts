import crypto from "node:crypto";
import { cache } from "react";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import type { Role } from "@prisma/client";
import { db } from "./db";

export const SESSION_COOKIE_NAME = "opscore_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Precomputed valid bcrypt hash used for constant-time comparison when username is not found
export const DUMMY_BCRYPT_HASH =
  "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export interface SessionUser {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  role: Role;
  squadId: string | null;
  squad: {
    id: string;
    code: string;
    name: string;
  } | null;
  mustChangePassword: boolean;
  isActive: boolean;
}

export interface ActiveSession {
  sessionId: string;
  expiresAt: Date;
  user: SessionUser;
}

export function generateRawSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, 10);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

export function getSessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.COOKIE_SECURE === "true",
    expires: expiresAt,
  };
}

export function setSessionCookie(
  response: NextResponse,
  rawToken: string,
  expiresAt: Date
): void {
  response.cookies.set(
    SESSION_COOKIE_NAME,
    rawToken,
    getSessionCookieOptions(expiresAt)
  );
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    ...getSessionCookieOptions(new Date(0)),
    maxAge: 0,
  });
}

export function extractRawTokenFromRequest(req?: Request): string | null {
  if (!req) return null;
  const cookieHeader = req.headers.get("cookie");
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const name = part.slice(0, eqIdx).trim();
    if (name === SESSION_COOKIE_NAME) {
      const value = part.slice(eqIdx + 1).trim();
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

async function resolveRawSessionToken(req?: Request): Promise<string | null> {
  const fromReq = extractRawTokenFromRequest(req);
  if (fromReq) return fromReq;

  try {
    const cookieStore = await cookies();
    return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  } catch {
    return null;
  }
}

export async function createSession(userId: string): Promise<{
  rawToken: string;
  sessionId: string;
  expiresAt: Date;
}> {
  const now = new Date();
  // Best-effort cleanup of expired sessions so stale rows do not accumulate
  await db.session.deleteMany({ where: { expiresAt: { lte: now } } }).catch(() => {});

  const rawToken = generateRawSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  const session = await db.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
    },
    select: {
      id: true,
      expiresAt: true,
    },
  });

  return {
    rawToken,
    sessionId: session.id,
    expiresAt: session.expiresAt,
  };
}

async function lookupSessionByRawToken(
  rawToken: string | null
): Promise<ActiveSession | null> {
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const session = await db.session.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      expiresAt: true,
      user: {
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
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt.getTime() <= Date.now()) {
    await db.session.deleteMany({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (!session.user.isActive) {
    await db.session
      .deleteMany({ where: { userId: session.user.id } })
      .catch(() => {});
    return null;
  }

  return {
    sessionId: session.id,
    expiresAt: session.expiresAt,
    user: session.user,
  };
}

/**
 * Per-request memoized Server Component session lookup so layout.tsx + page.tsx
 * hit the Session table at most once per navigation.
 */
const getCachedServerComponentSession = cache(
  async (): Promise<ActiveSession | null> => {
    const rawToken = await resolveRawSessionToken();
    return lookupSessionByRawToken(rawToken);
  }
);

export async function getSession(req?: Request): Promise<ActiveSession | null> {
  if (!req) {
    return getCachedServerComponentSession();
  }
  const rawToken = await resolveRawSessionToken(req);
  return lookupSessionByRawToken(rawToken);
}

export async function revokeSessionByToken(rawToken: string): Promise<void> {
  const tokenHash = hashSessionToken(rawToken);
  await db.session.deleteMany({ where: { tokenHash } });
}
