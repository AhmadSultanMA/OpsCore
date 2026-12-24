import { Flame } from "lucide-react";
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
    <Badge variant="danger" size="sm" className={className}>
      <Flame className="h-3 w-3" aria-hidden="true" />
      <span>Highlight / Critical</span>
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
