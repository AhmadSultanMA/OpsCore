import { z } from "zod";
import { toWibDateParts } from "./week";

export const roleSchema = z.enum(["ADMIN", "TEAM_LEAD", "OFFICER"]);

export const appStatusSchema = z.enum([
  "ACTIVE",
  "MAINTENANCE",
  "PLANNED",
  "DEPRECATED",
  "ARCHIVED",
]);

export const criticalitySchema = z.enum(["CRITICAL", "HIGH", "MODERATE", "LOW"]);

export const dossierBlockTypeSchema = z.enum([
  "MARKDOWN",
  "KEY_VALUE",
  "LINK_CARD",
  "CONTACT",
  "MILESTONE",
  "INCIDENT_NOTE",
]);

export const linkCategorySchema = z.enum([
  "ARCHITECTURE",
  "SHAREPOINT",
  "RUNBOOK",
  "MONITORING",
  "TICKET",
  "REPOSITORY",
  "OTHER",
]);

export const activityCategorySchema = z.enum([
  "PROJECT",
  "BAU",
  "PROD_ISSUE",
  "CHANGE",
  "IMPROVEMENT",
]);

export const activityStatusSchema = z.enum([
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "REVISION_REQUESTED",
]);

export const weeklyReportStatusSchema = z.enum([
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "REVISION_REQUESTED",
]);

export const appProjectStatusSchema = z.enum([
  "PLANNED",
  "IN_PROGRESS",
  "SIT_UAT",
  "LIVE",
  "ON_HOLD",
  "CANCELLED",
]);

export const entityIdSchema = z.string().trim().min(1, "ID is required").max(128);

export const isoDateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
  .refine((val) => {
    try {
      toWibDateParts(val);
      return true;
    } catch {
      return false;
    }
  }, "Invalid calendar date");

export const weekKeySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/, "Week key must match YYYY-Www");

export const progressPctSchema = z
  .number()
  .int("Progress must be a whole integer")
  .min(0, "Progress cannot be less than 0")
  .max(100, "Progress cannot exceed 100");

/**
 * Strict absolute http/https URL guard.
 * Rejects javascript:, data:, vbscript:, file:, protocol-relative, and relative URLs.
 */
export const httpUrlSchema = z
  .string()
  .trim()
  .min(1, "URL is required")
  .max(2048, "URL is too long")
  .refine((value) => {
    if (!/^https?:\/\//i.test(value)) return false;
    try {
      const parsed = new URL(value);
      return (
        (parsed.protocol === "http:" || parsed.protocol === "https:") &&
        parsed.hostname.length > 0 &&
        !parsed.hostname.includes(" ")
      );
    } catch {
      return false;
    }
  }, "URL must be a valid absolute http:// or https:// link");

const dossierBlockBaseSchema = z.object({
  id: z.string().uuid("Block id must be a valid UUID"),
  order: z.number().int().min(0),
  title: z.string().trim().min(1, "Block title is required").max(200),
});

export const markdownBlockSchema = dossierBlockBaseSchema.extend({
  type: z.literal("MARKDOWN"),
  body: z.string().max(50000),
});

export const keyValueItemSchema = z.object({
  key: z.string().trim().min(1, "Key is required").max(120),
  value: z.string().trim().min(1, "Value is required").max(1000),
  env: z.string().trim().max(60).optional(),
});

export const keyValueBlockSchema = dossierBlockBaseSchema.extend({
  type: z.literal("KEY_VALUE"),
  items: z.array(keyValueItemSchema).max(100),
});

export const linkCardBlockSchema = dossierBlockBaseSchema.extend({
  type: z.literal("LINK_CARD"),
  url: httpUrlSchema,
  description: z.string().trim().max(500).optional(),
  category: linkCategorySchema,
});

export const contactItemSchema = z.object({
  name: z.string().trim().min(1, "Contact name is required").max(120),
  role: z.string().trim().min(1, "Contact role is required").max(120),
  unitOrVendor: z.string().trim().max(120).optional(),
  contact: z.string().trim().max(200).optional(),
});

export const contactBlockSchema = dossierBlockBaseSchema.extend({
  type: z.literal("CONTACT"),
  items: z.array(contactItemSchema).max(100),
});

export const milestoneItemSchema = z.object({
  date: isoDateStringSchema,
  label: z.string().trim().min(1, "Milestone label is required").max(200),
  status: z.string().trim().max(80).optional(),
});

export const milestoneBlockSchema = dossierBlockBaseSchema.extend({
  type: z.literal("MILESTONE"),
  items: z.array(milestoneItemSchema).max(100),
});

export const incidentNoteBlockSchema = dossierBlockBaseSchema.extend({
  type: z.literal("INCIDENT_NOTE"),
  date: isoDateStringSchema,
  ticketRef: z.string().trim().max(100).optional(),
  issue: z.string().trim().min(1, "Incident issue is required").max(5000),
  rca: z.string().trim().max(5000).optional(),
  resolution: z.string().trim().max(5000).optional(),
});

export const dossierBlockSchema = z.discriminatedUnion("type", [
  markdownBlockSchema,
  keyValueBlockSchema,
  linkCardBlockSchema,
  contactBlockSchema,
  milestoneBlockSchema,
  incidentNoteBlockSchema,
]);

export const dossierBlocksArraySchema = z.array(dossierBlockSchema).max(100);

export type DossierBlock = z.infer<typeof dossierBlockSchema>;

// Auth & User Schemas
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{2,50}$/, "Username must be 2-50 lowercase letters, numbers, dots, underscores, or hyphens");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password cannot exceed 128 characters");

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, "Username is required").max(50),
  password: z.string().min(1, "Password is required").max(128),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required").max(128),
    newPassword: passwordSchema,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must differ from current password",
    path: ["newPassword"],
  });

export const createUserSchema = z.object({
  username: usernameSchema,
  displayName: z.string().trim().min(1, "Display name is required").max(120),
  email: z.string().trim().email("Invalid email").max(160).nullable().optional(),
  password: passwordSchema,
  role: roleSchema,
  squadId: entityIdSchema.nullable().optional(),
});

export const updateUserSchema = z.object({
  displayName: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().email("Invalid email").max(160).nullable().optional(),
  role: roleSchema.optional(),
  squadId: entityIdSchema.nullable().optional(),
  isActive: z.boolean().optional(),
});

export const resetPasswordSchema = z.object({
  newPassword: passwordSchema,
});

// Application Schemas
export const appCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{2,32}$/, "Code must be 2-32 uppercase letters, numbers, underscores, or hyphens");

export const createAppSchema = z.object({
  code: appCodeSchema,
  name: z.string().trim().min(1, "Application name is required").max(160),
  aliases: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  summary: z.string().trim().max(2000).nullable().optional(),
  squadId: entityIdSchema,
  sme1Id: entityIdSchema.nullable().optional(),
  sme2Id: entityIdSchema.nullable().optional(),
  status: appStatusSchema.optional().default("ACTIVE"),
  criticality: criticalitySchema.optional().default("MODERATE"),
});

export const updateAppSchema = z.object({
  version: z.number().int().min(1),
  code: appCodeSchema.optional(),
  name: z.string().trim().min(1).max(160).optional(),
  aliases: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  summary: z.string().trim().max(2000).nullable().optional(),
  sme1Id: entityIdSchema.nullable().optional(),
  sme2Id: entityIdSchema.nullable().optional(),
  status: appStatusSchema.optional(),
  criticality: criticalitySchema.optional(),
  dossierBlocks: dossierBlocksArraySchema.optional(),
});

export const updateAppEditorsSchema = z.object({
  userIds: z.array(entityIdSchema).max(50),
});

// Application Project Schemas
export const projectCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[A-Z0-9_-]{2,40}$/,
    "Project code must be 2-40 uppercase letters, numbers, underscores, or hyphens"
  );

export const projectLinkSchema = z.object({
  id: z.string().trim().min(1).max(64),
  title: z.string().trim().min(1, "Link title is required").max(160),
  url: httpUrlSchema,
  description: z.string().trim().max(500).nullable().optional(),
  category: linkCategorySchema,
});

export type ProjectLink = z.infer<typeof projectLinkSchema>;

export const projectLinksArraySchema = z
  .array(projectLinkSchema)
  .max(30, "Maximum 30 links per project");

const nullableIsoDateSchema = z
  .union([isoDateStringSchema, z.literal("")])
  .nullable()
  .optional()
  .transform((v) => (v === "" ? null : v));

function validateProjectDates(
  data: {
    startDate?: string | null;
    targetDate?: string | null;
    liveDate?: string | null;
  },
  ctx: z.RefinementCtx
) {
  if (data.startDate && data.targetDate && data.targetDate < data.startDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["targetDate"],
      message: "Target date cannot be earlier than start date",
    });
  }
  if (data.startDate && data.liveDate && data.liveDate < data.startDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["liveDate"],
      message: "Live date cannot be earlier than start date",
    });
  }
}

export const createAppProjectSchema = z
  .object({
    code: projectCodeSchema,
    name: z.string().trim().min(1, "Project name is required").max(160),
    description: z.string().trim().max(2000).nullable().optional(),
    status: appProjectStatusSchema.optional().default("PLANNED"),
    startDate: nullableIsoDateSchema,
    targetDate: nullableIsoDateSchema,
    liveDate: nullableIsoDateSchema,
    leadUserId: entityIdSchema.nullable().optional(),
    notes: z.string().trim().max(10000).nullable().optional(),
    links: projectLinksArraySchema.optional().default([]),
  })
  .superRefine(validateProjectDates);

export const updateAppProjectSchema = z
  .object({
    code: projectCodeSchema.optional(),
    name: z.string().trim().min(1, "Project name is required").max(160).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    status: appProjectStatusSchema.optional(),
    startDate: nullableIsoDateSchema,
    targetDate: nullableIsoDateSchema,
    liveDate: nullableIsoDateSchema,
    leadUserId: entityIdSchema.nullable().optional(),
    notes: z.string().trim().max(10000).nullable().optional(),
    links: projectLinksArraySchema.optional(),
  })
  .superRefine(validateProjectDates);

// Daily Activity Schemas
export const createActivitySchema = z.object({
  squadId: entityIdSchema.optional(),
  applicationId: entityIdSchema.nullable().optional(),
  projectId: entityIdSchema.nullable().optional(),
  activityDate: z.union([isoDateStringSchema, z.string().datetime()]),
  category: activityCategorySchema,
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().min(1, "Description is required").max(10000),
  ticketRef: z.string().trim().max(100).nullable().optional(),
  keyUpdate: z.string().trim().max(2000).nullable().optional(),
  nextWeekPlan: z.string().trim().max(2000).nullable().optional(),
  progressPct: progressPctSchema,
  picIds: z.array(entityIdSchema).min(1, "At least one PIC is required").max(20),
  status: z.enum(["DRAFT", "SUBMITTED"]).optional().default("DRAFT"),
});

export const updateActivitySchema = z.object({
  version: z.number().int().min(1),
  applicationId: entityIdSchema.nullable().optional(),
  projectId: entityIdSchema.nullable().optional(),
  activityDate: z.union([isoDateStringSchema, z.string().datetime()]).optional(),
  category: activityCategorySchema.optional(),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().min(1).max(10000).optional(),
  ticketRef: z.string().trim().max(100).nullable().optional(),
  keyUpdate: z.string().trim().max(2000).nullable().optional(),
  nextWeekPlan: z.string().trim().max(2000).nullable().optional(),
  progressPct: progressPctSchema.optional(),
  picIds: z.array(entityIdSchema).min(1).max(20).optional(),
  resubmit: z.boolean().optional(),
  resubmissionNote: z.string().trim().max(2000).nullable().optional(),
});

export const submitActivitySchema = z.object({
  resubmissionNote: z.string().trim().max(2000).nullable().optional(),
});

export const reviewCommentSchema = z.object({
  reviewComment: z.string().trim().min(1, "Review comment is required").max(2000),
});

export const optionalReviewCommentSchema = z.object({
  reviewComment: z.string().trim().max(2000).nullable().optional(),
});

// Weekly Report Schemas
export const createWeeklyReportSchema = z.object({
  squadId: entityIdSchema.optional(),
  weekKey: weekKeySchema,
});

export const updateWeeklyReportSchema = z.object({
  version: z.number().int().min(1),
  executiveSummary: z.string().trim().max(10000).nullable().optional(),
  updateNote: z.string().trim().max(2000).nullable().optional(),
});

export const submitWeeklyReportSchema = z.object({
  updateNote: z.string().trim().max(2000).nullable().optional(),
});

export const updateWeeklyReportItemSchema = z.object({
  progressFromLastWeek: z.string().trim().max(5000).nullable().optional(),
  statusThisWeek: z.string().trim().max(5000).nullable().optional(),
  nextWeekPlan: z.string().trim().max(5000).nullable().optional(),
  isHighlight: z.boolean().optional(),
  highlightReason: z.string().trim().max(2000).nullable().optional(),
  sortOrder: z.number().int().min(0).optional(),
});
