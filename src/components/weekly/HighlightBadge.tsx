import { Flame, PlusCircle, RefreshCw } from "lucide-react";
import type { WeeklyReportStatus } from "@prisma/client";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";

const WEEKLY_STATUS_META: Record<
  WeeklyReportStatus,
  { label: string; variant: BadgeVariant }
> = {
  DRAFT: { label: "Draft", variant: "neutral" },
  SUBMITTED: { label: "Submitted for Review", variant: "info" },
  APPROVED: { label: "Approved", variant: "success" },
  REVISION_REQUESTED: { label: "Revision Requested", variant: "warning" },
};

export function HighlightBadge({ className = "" }: { className?: string }) {
  return (
    <Badge
      variant="warning"
      size="sm"
      className={`border-amber-300 bg-amber-50 text-amber-950 ${className}`.trim()}
    >
      <Flame className="h-3 w-3 text-orange-600" aria-hidden="true" />
      <span>Highlight / Critical</span>
    </Badge>
  );
}

export function WeeklyUpdatedBadge({
  submissionCount,
  newItemsCount = 0,
  status,
  className = "",
}: {
  submissionCount: number;
  newItemsCount?: number;
  status?: WeeklyReportStatus;
  className?: string;
}) {
  const isDraftingUpdate =
    (status === "DRAFT" || status === "REVISION_REQUESTED") &&
    submissionCount >= 1;

  if (isDraftingUpdate) {
    return (
      <Badge
        variant="info"
        size="sm"
        className={`border-sky-300 bg-sky-50 text-sky-950 ${className}`.trim()}
      >
        <RefreshCw className="h-3 w-3 text-sky-700" aria-hidden="true" />
        <span>
          Editing Update (v{submissionCount + 1})
          {newItemsCount > 0 ? ` · +${newItemsCount} new` : ""}
        </span>
      </Badge>
    );
  }

  if (submissionCount <= 1) return null;

  return (
    <Badge
      variant="info"
      size="sm"
      className={`border-sky-300 bg-sky-50 text-sky-950 ${className}`.trim()}
    >
      <RefreshCw className="h-3 w-3 text-sky-700" aria-hidden="true" />
      <span>
        Updated · v{submissionCount}
        {newItemsCount > 0 ? ` (+${newItemsCount} new)` : ""}
      </span>
    </Badge>
  );
}

export function NewlyAddedItemBadge({
  round,
  isApproved = false,
}: {
  round: number;
  isApproved?: boolean;
}) {
  if (isApproved) {
    return (
      <Badge variant="neutral" size="sm">
        <span>Added in v{round}</span>
      </Badge>
    );
  }

  return (
    <Badge
      variant="info"
      size="sm"
      className="border-sky-300 bg-sky-50 text-sky-950"
    >
      <PlusCircle className="h-3 w-3 text-sky-700" aria-hidden="true" />
      <span>Newly Added</span>
    </Badge>
  );
}

export function WeeklyStatusBadge({
  status,
}: {
  status: WeeklyReportStatus;
}) {
  const meta = WEEKLY_STATUS_META[status];
  return (
    <Badge variant={meta.variant} size="md">
      {meta.label}
    </Badge>
  );
}
