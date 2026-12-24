import type { Prisma, PrismaClient } from "@prisma/client";
import { db } from "./db";

const SENSITIVE_KEY_PATTERN =
  /password|passwd|secret|token|cookie|authorization|hash|private[_-]?key|api[_-]?key/i;

/**
 * Recursively strips passwords, tokens, hashes, cookies, and secret keys
 * so sensitive material can never enter AuditLog.metadata.
 */
export function sanitizeAuditMetadata(value: unknown): Prisma.InputJsonValue {
  if (value === null || value === undefined) {
    return {};
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((item) =>
      item === null ? null : sanitizeAuditMetadata(item)
    ) as Prisma.InputJsonArray;
  }

  if (typeof value === "object") {
    const clean: Record<string, Prisma.InputJsonValue | null> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) continue;
      if (val === undefined) continue;
      clean[key] = val === null ? null : sanitizeAuditMetadata(val);
    }
    return clean as Prisma.InputJsonObject;
  }

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  return String(value);
}

export interface WriteAuditLogInput {
  actorId?: string | null;
  entityType: string;
  entityId: string;
  action: string;
  squadId?: string | null;
  metadata?: Record<string, unknown>;
}

type AuditDbClient = Prisma.TransactionClient | PrismaClient;

export async function writeAuditLog(
  input: WriteAuditLogInput,
  client: AuditDbClient = db
): Promise<void> {
  const safeMetadata = sanitizeAuditMetadata(input.metadata ?? {});
  await client.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      squadId: input.squadId ?? null,
      metadata: safeMetadata,
    },
  });
}
