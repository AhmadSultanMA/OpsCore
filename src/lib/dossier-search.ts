import { Prisma } from "@prisma/client";
import { dossierBlocksArraySchema, type DossierBlock } from "./validation";

export interface ApplicationHeaderFields {
  code: string;
  name: string;
  aliases?: readonly string[];
  summary?: string | null;
}

export function parseStoredDossierBlocks(raw: unknown): DossierBlock[] {
  const parsed = dossierBlocksArraySchema.safeParse(raw);
  if (!parsed.success) return [];
  return [...parsed.data].sort((a, b) => a.order - b.order);
}

/**
 * Builds the lowercase denormalized searchText field across application headers
 * and all 6 dynamic dossier block variants (Markdown, KV IPs/hosts, Link Cards,
 * Contacts, Milestones, and Incident Notes).
 */
export function buildApplicationSearchText(
  header: ApplicationHeaderFields,
  blocks: readonly DossierBlock[]
): string {
  const parts: string[] = [
    header.code,
    header.name,
    ...(header.aliases ?? []),
    header.summary ?? "",
  ];

  for (const block of blocks) {
    parts.push(block.title);
    switch (block.type) {
      case "MARKDOWN":
        parts.push(block.body);
        break;
      case "KEY_VALUE":
        for (const item of block.items) {
          parts.push(item.key, item.value, item.env ?? "");
        }
        break;
      case "LINK_CARD":
        parts.push(block.url, block.description ?? "", block.category);
        break;
      case "CONTACT":
        for (const item of block.items) {
          parts.push(
            item.name,
            item.role,
            item.unitOrVendor ?? "",
            item.contact ?? ""
          );
        }
        break;
      case "MILESTONE":
        for (const item of block.items) {
          parts.push(item.date, item.label, item.status ?? "");
        }
        break;
      case "INCIDENT_NOTE":
        parts.push(
          block.date,
          block.ticketRef ?? "",
          block.issue,
          block.rca ?? "",
          block.resolution ?? ""
        );
        break;
    }
  }

  return parts
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export const APPLICATION_DETAIL_SELECT = {
  id: true,
  code: true,
  name: true,
  aliases: true,
  summary: true,
  squadId: true,
  ownerTeamLeadId: true,
  sme1Id: true,
  sme2Id: true,
  status: true,
  criticality: true,
  dossierBlocks: true,
  dossierBlockCount: true,
  version: true,
  archivedAt: true,
  createdById: true,
  updatedById: true,
  createdAt: true,
  updatedAt: true,
  squad: {
    select: {
      id: true,
      code: true,
      name: true,
      unit: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
    },
  },
  ownerTeamLead: {
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      isActive: true,
    },
  },
  sme1: {
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      isActive: true,
    },
  },
  sme2: {
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      isActive: true,
    },
  },
  editors: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      userId: true,
      grantedById: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          role: true,
          isActive: true,
        },
      },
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
  projects: {
    where: { archivedAt: null },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
      archivedAt: true,
    },
  },
} satisfies Prisma.ApplicationSelect;

/**
 * Lean projection for GET /api/apps and /apps directory SSR:
 * omits full `dossierBlocks` JSON and heavy relation rows.
 */
export const APPLICATION_LIST_SELECT = {
  id: true,
  code: true,
  name: true,
  aliases: true,
  summary: true,
  squadId: true,
  ownerTeamLeadId: true,
  sme1Id: true,
  sme2Id: true,
  status: true,
  criticality: true,
  dossierBlockCount: true,
  version: true,
  archivedAt: true,
  updatedAt: true,
  squad: {
    select: {
      id: true,
      code: true,
      name: true,
      unit: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
    },
  },
  ownerTeamLead: {
    select: {
      id: true,
      username: true,
      displayName: true,
    },
  },
  sme1: {
    select: {
      id: true,
      username: true,
      displayName: true,
    },
  },
  sme2: {
    select: {
      id: true,
      username: true,
      displayName: true,
    },
  },
  editors: {
    select: {
      userId: true,
    },
  },
  projects: {
    where: { archivedAt: null },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
      archivedAt: true,
    },
  },
} satisfies Prisma.ApplicationSelect;
