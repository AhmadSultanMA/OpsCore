"use client";

import { Check } from "lucide-react";
import type { ActivityMemberOption } from "./StatusBadge";

export interface MultiPicSelectProps {
  members: ActivityMemberOption[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  disabled?: boolean;
}

export function MultiPicSelect({
  members,
  selectedIds,
  onChange,
  disabled = false,
}: MultiPicSelectProps) {
  function toggle(userId: string) {
    if (disabled) return;
    if (selectedIds.includes(userId)) {
      onChange(selectedIds.filter((id) => id !== userId));
    } else {
      onChange([...selectedIds, userId]);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-800">
          PICs (select one or more squad members)
        </span>
        <span className="text-slate-500 tabular-nums">
          {selectedIds.length} selected
        </span>
      </div>

      {members.length === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
          No active squad members available.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {members.map((member) => {
            const active = selectedIds.includes(member.id);
            return (
              <button
                key={member.id}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => toggle(member.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                  active
                    ? "border-teal-700 bg-teal-50 text-teal-900"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {active && (
                  <Check className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                )}
                <span>{member.displayName}</span>
                <span className="text-[10px] text-slate-500">
                  {member.role === "TEAM_LEAD" ? "TL" : "Officer"}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
