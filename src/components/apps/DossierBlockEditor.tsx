"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  FileText,
  KeyRound,
  Link2,
  Milestone,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import type { DossierBlock } from "@/lib/validation";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SafeMarkdown } from "./BlockRenderer";

const LINK_CATEGORIES = [
  "ARCHITECTURE",
  "SHAREPOINT",
  "RUNBOOK",
  "MONITORING",
  "TICKET",
  "REPOSITORY",
  "OTHER",
] as const;

function createUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function todayWibString(): string {
  const now = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return now.toISOString().slice(0, 10);
}

function buildEmptyBlock(type: DossierBlock["type"], order: number): DossierBlock {
  const id = createUuid();
  switch (type) {
    case "MARKDOWN":
      return {
        id,
        type: "MARKDOWN",
        order,
        title: "Operational Notes",
        body: "",
      };
    case "KEY_VALUE":
      return {
        id,
        type: "KEY_VALUE",
        order,
        title: "Endpoints & Metadata",
        items: [{ key: "", value: "", env: "PROD" }],
      };
    case "LINK_CARD":
      return {
        id,
        type: "LINK_CARD",
        order,
        title: "External Documentation",
        url: "https://",
        description: "",
        category: "RUNBOOK",
      };
    case "CONTACT":
      return {
        id,
        type: "CONTACT",
        order,
        title: "Escalation Contacts",
        items: [{ name: "", role: "", unitOrVendor: "", contact: "" }],
      };
    case "MILESTONE":
      return {
        id,
        type: "MILESTONE",
        order,
        title: "Milestones",
        items: [{ date: todayWibString(), label: "", status: "Planned" }],
      };
    case "INCIDENT_NOTE":
      return {
        id,
        type: "INCIDENT_NOTE",
        order,
        title: "Incident Note",
        date: todayWibString(),
        ticketRef: "",
        issue: "",
        rca: "",
        resolution: "",
      };
  }
}

function reindexBlocks(list: DossierBlock[]): DossierBlock[] {
  return list.map((b, index) => ({ ...b, order: index }));
}

interface DossierBlockCardProps {
  block: DossierBlock;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  isHighlighted: boolean;
  isPreview: boolean;
  disabled: boolean;
  onUpdateById: (id: string, nextBlock: DossierBlock) => void;
  onMoveById: (id: string, direction: -1 | 1) => void;
  onRemoveById: (id: string) => void;
  onSetPreview: (id: string, preview: boolean) => void;
  onTitleRef: (id: string, el: HTMLInputElement | null) => void;
}

const DossierBlockCard = memo(function DossierBlockCard({
  block,
  index,
  isFirst,
  isLast,
  isHighlighted,
  isPreview,
  disabled,
  onUpdateById,
  onMoveById,
  onRemoveById,
  onSetPreview,
  onTitleRef,
}: DossierBlockCardProps) {
  function updateBlock(_idx: number, nextBlock: DossierBlock) {
    onUpdateById(block.id, nextBlock);
  }

  return (
    <div
      className={`rounded-xl border bg-white p-4 space-y-3 transition-all duration-300 ${
        isHighlighted
          ? "border-teal-500 ring-2 ring-teal-500/40"
          : "border-slate-200"
      }`}
    >
              {/* Block header & reorder controls */}
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
                <Badge variant="primary" size="sm">
                  {block.type.replace("_", " ")}
                </Badge>
                <input
                  ref={(el) => onTitleRef(block.id, el)}
                  type="text"
                  disabled={disabled}
                  value={block.title}
                  onChange={(e) =>
                    updateBlock(index, { ...block, title: e.target.value })
                  }
                  placeholder="Block title"
                  aria-label="Block title"
                  className="h-8 flex-1 min-w-[180px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-medium text-slate-900 focus:border-teal-700 disabled:bg-slate-50"
                />
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={disabled || isFirst}
                    onClick={() => onMoveById(block.id, -1)}
                    aria-label="Move block up"
                    title="Move up"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={disabled || isLast}
                    onClick={() => onMoveById(block.id, 1)}
                    aria-label="Move block down"
                    title="Move down"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onRemoveById(block.id)}
                    aria-label="Remove block"
                    title="Remove block"
                    className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Type-specific fields */}
              {block.type === "MARKDOWN" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      Supports GitHub Flavored Markdown (raw HTML disabled for
                      safety).
                    </span>
                    <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => onSetPreview(block.id, false)}
                        className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                          !isPreview
                            ? "bg-teal-700 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Write
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetPreview(block.id, true)}
                        className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                          isPreview
                            ? "bg-teal-700 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Preview
                      </button>
                    </div>
                  </div>

                  {isPreview ? (
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                      <SafeMarkdown content={block.body} />
                    </div>
                  ) : (
                    <textarea
                      rows={5}
                      disabled={disabled}
                      value={block.body}
                      onChange={(e) =>
                        updateBlock(index, { ...block, body: e.target.value })
                      }
                      placeholder="Write operational runbook notes, architecture context, or checklists..."
                      className="block w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 disabled:bg-slate-50"
                    />
                  )}
                </div>
              )}

              {block.type === "KEY_VALUE" && (
                <div className="space-y-2">
                  {block.items.map((item, rowIdx) => (
                    <div
                      key={rowIdx}
                      className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1.4fr_120px_auto]"
                    >
                      <input
                        type="text"
                        disabled={disabled}
                        value={item.key}
                        onChange={(e) => {
                          const items = [...block.items];
                          items[rowIdx] = { ...item, key: e.target.value };
                          updateBlock(index, { ...block, items });
                        }}
                        placeholder="Key (e.g. App Node IP)"
                        className="h-8 rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-teal-700"
                      />
                      <input
                        type="text"
                        disabled={disabled}
                        value={item.value}
                        onChange={(e) => {
                          const items = [...block.items];
                          items[rowIdx] = { ...item, value: e.target.value };
                          updateBlock(index, { ...block, items });
                        }}
                        placeholder="Non-secret value (e.g. 10.240.1.10:8080)"
                        className="h-8 rounded-lg border border-slate-300 px-2.5 font-mono text-xs text-slate-900 focus:border-teal-700"
                      />
                      <input
                        type="text"
                        disabled={disabled}
                        value={item.env ?? ""}
                        onChange={(e) => {
                          const items = [...block.items];
                          items[rowIdx] = {
                            ...item,
                            env: e.target.value || undefined,
                          };
                          updateBlock(index, { ...block, items });
                        }}
                        placeholder="Env (PROD)"
                        className="h-8 rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-teal-700"
                      />
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          const items = block.items.filter((_, i) => i !== rowIdx);
                          updateBlock(index, { ...block, items });
                        }}
                        aria-label="Remove row"
                        className="h-8 rounded-lg border border-slate-200 px-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    onClick={() =>
                      updateBlock(index, {
                        ...block,
                        items: [...block.items, { key: "", value: "", env: "" }],
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add row
                  </Button>
                </div>
              )}

              {block.type === "LINK_CARD" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px]">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        URL (absolute http:// or https:// link only)
                      </label>
                      <input
                        type="url"
                        disabled={disabled}
                        value={block.url}
                        onChange={(e) =>
                          updateBlock(index, { ...block, url: e.target.value })
                        }
                        placeholder="https://sharepoint.internal/..."
                        className="mt-1 block h-8 w-full rounded-lg border border-slate-300 px-2.5 font-mono text-xs text-slate-900 focus:border-teal-700"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Category
                      </label>
                      <select
                        disabled={disabled}
                        value={block.category}
                        onChange={(e) =>
                          updateBlock(index, {
                            ...block,
                            category: e.target.value as (typeof LINK_CATEGORIES)[number],
                          })
                        }
                        className="mt-1 block h-8 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-teal-700"
                      >
                        {LINK_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Description{" "}
                      <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      type="text"
                      disabled={disabled}
                      value={block.description ?? ""}
                      onChange={(e) =>
                        updateBlock(index, {
                          ...block,
                          description: e.target.value || undefined,
                        })
                      }
                      placeholder="Short note explaining what this external link contains"
                      className="mt-1 block h-8 w-full rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-teal-700"
                    />
                  </div>
                </div>
              )}

              {block.type === "CONTACT" && (
                <div className="space-y-2">
                  {block.items.map((item, rowIdx) => (
                    <div
                      key={rowIdx}
                      className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]"
                    >
                      <input
                        type="text"
                        disabled={disabled}
                        value={item.name}
                        onChange={(e) => {
                          const items = [...block.items];
                          items[rowIdx] = { ...item, name: e.target.value };
                          updateBlock(index, { ...block, items });
                        }}
                        placeholder="Name"
                        className="h-8 rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-teal-700"
                      />
                      <input
                        type="text"
                        disabled={disabled}
                        value={item.role}
                        onChange={(e) => {
                          const items = [...block.items];
                          items[rowIdx] = { ...item, role: e.target.value };
                          updateBlock(index, { ...block, items });
                        }}
                        placeholder="Role"
                        className="h-8 rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-teal-700"
                      />
                      <input
                        type="text"
                        disabled={disabled}
                        value={item.unitOrVendor ?? ""}
                        onChange={(e) => {
                          const items = [...block.items];
                          items[rowIdx] = {
                            ...item,
                            unitOrVendor: e.target.value || undefined,
                          };
                          updateBlock(index, { ...block, items });
                        }}
                        placeholder="Unit / Vendor"
                        className="h-8 rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-teal-700"
                      />
                      <input
                        type="text"
                        disabled={disabled}
                        value={item.contact ?? ""}
                        onChange={(e) => {
                          const items = [...block.items];
                          items[rowIdx] = {
                            ...item,
                            contact: e.target.value || undefined,
                          };
                          updateBlock(index, { ...block, items });
                        }}
                        placeholder="Ext / Email / Group"
                        className="h-8 rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-teal-700"
                      />
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          const items = block.items.filter((_, i) => i !== rowIdx);
                          updateBlock(index, { ...block, items });
                        }}
                        aria-label="Remove contact"
                        className="h-8 rounded-lg border border-slate-200 px-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    onClick={() =>
                      updateBlock(index, {
                        ...block,
                        items: [
                          ...block.items,
                          { name: "", role: "", unitOrVendor: "", contact: "" },
                        ],
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add contact
                  </Button>
                </div>
              )}

              {block.type === "MILESTONE" && (
                <div className="space-y-2">
                  {block.items.map((item, rowIdx) => (
                    <div
                      key={rowIdx}
                      className="grid grid-cols-1 gap-2 sm:grid-cols-[150px_1fr_140px_auto]"
                    >
                      <input
                        type="date"
                        disabled={disabled}
                        value={item.date}
                        onChange={(e) => {
                          const items = [...block.items];
                          items[rowIdx] = { ...item, date: e.target.value };
                          updateBlock(index, { ...block, items });
                        }}
                        className="h-8 rounded-lg border border-slate-300 px-2.5 font-mono text-xs text-slate-900 focus:border-teal-700"
                      />
                      <input
                        type="text"
                        disabled={disabled}
                        value={item.label}
                        onChange={(e) => {
                          const items = [...block.items];
                          items[rowIdx] = { ...item, label: e.target.value };
                          updateBlock(index, { ...block, items });
                        }}
                        placeholder="Milestone label"
                        className="h-8 rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-teal-700"
                      />
                      <input
                        type="text"
                        disabled={disabled}
                        value={item.status ?? ""}
                        onChange={(e) => {
                          const items = [...block.items];
                          items[rowIdx] = {
                            ...item,
                            status: e.target.value || undefined,
                          };
                          updateBlock(index, { ...block, items });
                        }}
                        placeholder="Status"
                        className="h-8 rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-teal-700"
                      />
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          const items = block.items.filter((_, i) => i !== rowIdx);
                          updateBlock(index, { ...block, items });
                        }}
                        aria-label="Remove milestone"
                        className="h-8 rounded-lg border border-slate-200 px-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    onClick={() =>
                      updateBlock(index, {
                        ...block,
                        items: [
                          ...block.items,
                          { date: todayWibString(), label: "", status: "Planned" },
                        ],
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add milestone
                  </Button>
                </div>
              )}

              {block.type === "INCIDENT_NOTE" && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Date
                      </label>
                      <input
                        type="date"
                        disabled={disabled}
                        value={block.date}
                        onChange={(e) =>
                          updateBlock(index, { ...block, date: e.target.value })
                        }
                        className="mt-1 block h-8 w-full rounded-lg border border-slate-300 px-2.5 font-mono text-xs text-slate-900 focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Ticket Ref{" "}
                        <span className="font-normal text-slate-400">
                          (optional)
                        </span>
                      </label>
                      <input
                        type="text"
                        disabled={disabled}
                        value={block.ticketRef ?? ""}
                        onChange={(e) =>
                          updateBlock(index, {
                            ...block,
                            ticketRef: e.target.value || undefined,
                          })
                        }
                        placeholder="e.g. PIR-2026-014"
                        className="mt-1 block h-8 w-full rounded-lg border border-slate-300 px-2.5 font-mono text-xs text-slate-900 focus:border-teal-700"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Issue Summary
                    </label>
                    <textarea
                      rows={2}
                      disabled={disabled}
                      value={block.issue}
                      onChange={(e) =>
                        updateBlock(index, { ...block, issue: e.target.value })
                      }
                      placeholder="What happened?"
                      className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 focus:border-teal-700"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        RCA{" "}
                        <span className="font-normal text-slate-400">
                          (optional)
                        </span>
                      </label>
                      <textarea
                        rows={2}
                        disabled={disabled}
                        value={block.rca ?? ""}
                        onChange={(e) =>
                          updateBlock(index, {
                            ...block,
                            rca: e.target.value || undefined,
                          })
                        }
                        placeholder="Root cause analysis..."
                        className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 focus:border-teal-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Resolution{" "}
                        <span className="font-normal text-slate-400">
                          (optional)
                        </span>
                      </label>
                      <textarea
                        rows={2}
                        disabled={disabled}
                        value={block.resolution ?? ""}
                        onChange={(e) =>
                          updateBlock(index, {
                            ...block,
                            resolution: e.target.value || undefined,
                          })
                        }
                        placeholder="Mitigation and permanent fix..."
                        className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 focus:border-teal-700"
                      />
                    </div>
                  </div>
                </div>
              )}
    </div>
  );
});

export interface DossierBlockEditorProps {
  blocks: DossierBlock[];
  onChange: (next: DossierBlock[]) => void;
  disabled?: boolean;
}

export function DossierBlockEditor({
  blocks,
  onChange,
  disabled = false,
}: DossierBlockEditorProps) {
  const [previewIds, setPreviewIds] = useState<Record<string, boolean>>({});
  const [highlightedBlockId, setHighlightedBlockId] = useState<string | null>(
    null
  );
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const titleInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!pendingFocusId) return;
    const input = titleInputRefs.current[pendingFocusId];
    if (input) {
      input.focus();
      input.select();
      setPendingFocusId(null);
    }
  }, [pendingFocusId, blocks]);

  const handleTitleRef = useCallback(
    (id: string, el: HTMLInputElement | null) => {
      titleInputRefs.current[id] = el;
    },
    []
  );

  const handleSetPreview = useCallback((id: string, preview: boolean) => {
    setPreviewIds((p) => (Boolean(p[id]) === preview ? p : { ...p, [id]: preview }));
  }, []);

  const handleUpdateById = useCallback(
    (id: string, nextBlock: DossierBlock) => {
      const curr = blocksRef.current;
      const idx = curr.findIndex((b) => b.id === id);
      if (idx === -1) return;
      const copy = [...curr];
      copy[idx] = { ...nextBlock, order: idx };
      onChangeRef.current(copy);
    },
    []
  );

  const handleMoveById = useCallback((id: string, direction: -1 | 1) => {
    const curr = blocksRef.current;
    const idx = curr.findIndex((b) => b.id === id);
    const target = idx + direction;
    if (idx === -1 || target < 0 || target >= curr.length) return;
    const copy = [...curr];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    onChangeRef.current(reindexBlocks(copy));
  }, []);

  const handleRemoveById = useCallback((id: string) => {
    const curr = blocksRef.current;
    onChangeRef.current(reindexBlocks(curr.filter((b) => b.id !== id)));
  }, []);

  function addBlock(type: DossierBlock["type"]) {
    const newBlock = buildEmptyBlock(type, 0);
    onChange(reindexBlocks([newBlock, ...blocks]));
    setPendingFocusId(newBlock.id);
    setHighlightedBlockId(newBlock.id);
    if (highlightTimerRef.current) {
      clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedBlockId((curr) => (curr === newBlock.id ? null : curr));
    }, 1500);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-slate-600">
          Add block:
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => addBlock("MARKDOWN")}
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Markdown
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => addBlock("KEY_VALUE")}
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          Key / Value
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => addBlock("LINK_CARD")}
        >
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          Link Card
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => addBlock("CONTACT")}
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          Contacts
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => addBlock("MILESTONE")}
        >
          <Milestone className="h-3.5 w-3.5" aria-hidden="true" />
          Milestones
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => addBlock("INCIDENT_NOTE")}
        >
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          Incident Note
        </Button>
      </div>

      {blocks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No dossier blocks yet. Choose a block type above to add architecture
          notes, non-secret endpoints, external link cards, contacts, milestones,
          or incident references.
        </div>
      ) : (
        <div className="space-y-4">
          {blocks.map((block, index) => (
            <DossierBlockCard
              key={block.id}
              block={block}
              index={index}
              isFirst={index === 0}
              isLast={index === blocks.length - 1}
              isHighlighted={highlightedBlockId === block.id}
              isPreview={Boolean(previewIds[block.id])}
              disabled={disabled}
              onUpdateById={handleUpdateById}
              onMoveById={handleMoveById}
              onRemoveById={handleRemoveById}
              onSetPreview={handleSetPreview}
              onTitleRef={handleTitleRef}
            />
          ))}
        </div>
      )}
    </div>
  );
}
