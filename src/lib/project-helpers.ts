import { Prisma, type AppProjectStatus } from "@prisma/client";
import { projectLinksArraySchema, type ProjectLink } from "./validation";

export const ACTIVE_PROJECT_STATUSES: readonly AppProjectStatus[] = [
  "PLANNED",
  "IN_PROGRESS",
  "SIT_UAT",
  "ON_HOLD",
];

export function isProjectActive(
  status: AppProjectStatus,
  archivedAt: Date | string | null
): boolean {
  return archivedAt === null && ACTIVE_PROJECT_STATUSES.includes(status);
}

export function parseProjectLinks(raw: unknown): ProjectLink[] {
  const parsed = projectLinksArraySchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

export const APP_PROJECT_SELECT = {
  id: true,
  applicationId: true,
  squadId: true,
  code: true,
  name: true,
  description: true,
  status: true,
  startDate: true,
  targetDate: true,
  liveDate: true,
  leadUserId: true,
  notes: true,
  links: true,
  archivedAt: true,
  createdById: true,
  updatedById: true,
  createdAt: true,
  updatedAt: true,
  leadUser: {
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
    },
  },
  createdBy: {
    select: {
      id: true,
      username: true,
      displayName: true,
    },
  },
  updatedBy: {
    select: {
      id: true,
      username: true,
      displayName: true,
    },
  },
  _count: {
    select: {
      activities: true,
    },
  },
} satisfies Prisma.AppProjectSelect;
