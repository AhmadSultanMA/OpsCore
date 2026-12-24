import { ShieldCheck } from "lucide-react";
import type {
  ActivityCategory,
  ActivityStatus,
  AppProjectStatus,
  Role,
} from "@prisma/client";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";

export interface ActivitySquadOption {
  id: string;
  code: string;
  name: string;
}

export interface ActivityAppOption {
  id: string;
  code: string;
  name: string;
  squadId: string;
}

export interface ActivityProjectOption {
  id: string;
  applicationId: string;
  code: string;
  name: string;
  status: AppProjectStatus;
}

export interface ActivityMemberOption {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  squadId: string | null;
}

export interface ActivityRecord {
  id: string;
  squadId: string;
  applicationId: string | null;
  projectId: string | null;
  activityDate: string;
  weekKey: string;
  periodMonth: string;
  category: ActivityCategory;
  title: string;
  description: string;
  ticketRef: string | null;
  keyUpdate: string | null;
  nextWeekPlan: string | null;
  progressPct: number;
  status: ActivityStatus;
  createdById: string;
  submittedAt: string | null;
  approvedById: string | null;
  approvedAt: string | null;
  isSelfApproved: boolean;
  reviewComment: string | null;
  revisionCount: number;
  lastResubmittedAt: string | null;
  lastRevisionComment: string | null;
  resubmissionNote: string | null;
  version: number;
  squad: { id: string; code: string; name: string };
  application: { id: string; code: string; name: string } | null;
  project?: {
    id: string;
    code: string;
    name: string;
    status: AppProjectStatus;
  } | null;
  createdBy: { id: string; username: string; displayName: string; role: Role };
  approvedBy: { id: string; username: string; displayName: string; role: Role } | null;
  pics: Array<{
    id: string;
    userId: string;
    user: { id: string; username: string; displayName: string; role: Role };
  }>;
}

const STATUS_META: Record<
  ActivityStatus,
  { label: string; variant: BadgeVariant }
> = {
  DRAFT: { label: "Draft", variant: "neutral" },
  SUBMITTED: { label: "Submitted", variant: "info" },
  APPROVED: { label: "Approved", variant: "success" },
  REVISION_REQUESTED: { label: "Revision Requested", variant: "warning" },
};

const CATEGORY_META: Record<
  ActivityCategory,
  { label: string; variant: BadgeVariant }
> = {
  PROJECT: { label: "Project", variant: "primary" },
  BAU: { label: "BAU", variant: "neutral" },
  PROD_ISSUE: { label: "Prod Issue", variant: "danger" },
  CHANGE: { label: "Change", variant: "info" },
  IMPROVEMENT: { label: "Improvement", variant: "success" },
};

export function ActivityStatusBadge({
  status,
  isSelfApproved = false,
  revisionCount = 0,
}: {
  status: ActivityStatus;
  isSelfApproved?: boolean;
  revisionCount?: number;
}) {
  const meta = STATUS_META[status];
  return (
    <div className="inline-flex flex-wrap items-center gap-1">
      <Badge variant={meta.variant} size="sm">
        {meta.label}
      </Badge>
      {status === "SUBMITTED" && revisionCount > 0 && (
        <Badge variant="neutral" size="sm">
          Revised · Waiting Re-approval
        </Badge>
      )}
      {status === "APPROVED" && isSelfApproved && (
        <Badge variant="warning" size="sm">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          <span>Self-Approved</span>
        </Badge>
      )}
    </div>
  );
}

export function ActivityCategoryBadge({
  category,
}: {
  category: ActivityCategory;
}) {
  const meta = CATEGORY_META[category];
  return (
    <Badge variant={meta.variant} size="sm">
      {meta.label}
    </Badge>
  );
}
