"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertTriangle,
  Calendar,
  ExternalLink,
  FileText,
  KeyRound,
  Link2,
  Milestone,
  Users,
} from "lucide-react";
import type { DossierBlock } from "@/lib/validation";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";

const LINK_CATEGORY_META: Record<
  Extract<DossierBlock, { type: "LINK_CARD" }>["category"],
  { label: string; variant: BadgeVariant }
> = {
  ARCHITECTURE: { label: "Architecture", variant: "primary" },
  SHAREPOINT: { label: "SharePoint", variant: "info" },
  RUNBOOK: { label: "Runbook", variant: "success" },
  MONITORING: { label: "Monitoring", variant: "warning" },
  TICKET: { label: "Ticket", variant: "danger" },
  REPOSITORY: { label: "Repository", variant: "neutral" },
  OTHER: { label: "Link", variant: "neutral" },
};

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

export function SafeMarkdown({ content }: { content: string }) {
  if (!content.trim()) {
    return <p className="text-sm italic text-slate-400">Empty note.</p>;
  }

  return (
    <div className="max-w-[72ch] space-y-3 text-sm leading-relaxed text-slate-800">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          h1: ({ children }) => (
            <h3 className="mt-4 text-base font-semibold text-slate-900">
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h4 className="mt-3 text-sm font-semibold text-slate-900">
              {children}
            </h4>
          ),
          h3: ({ children }) => (
            <h5 className="mt-2.5 text-sm font-medium text-slate-900">
              {children}
            </h5>
          ),
          p: ({ children }) => <p className="text-sm text-slate-700">{children}</p>,
          ul: ({ children }) => (
            <ul className="list-disc space-y-1 pl-5 text-slate-700">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1 pl-5 text-slate-700">{children}</ol>
          ),
          code: ({ children }) => (
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
              {children}
            </code>
          ),
          pre: ({ children }) => (
            <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800">
              {children}
            </pre>
          ),
          blockquote: ({ children }) => (
            <blockquote className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-slate-700 italic">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-200 text-xs">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-slate-200 bg-slate-50 px-3 py-1.5 text-left font-semibold text-slate-700">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border border-slate-200 px-3 py-1.5 text-slate-700">
              {children}
            </td>
          ),
          a: ({ href, children }) => {
            if (!href || !isSafeHttpUrl(href)) {
              return <span className="text-slate-600">{children}</span>;
            }
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-teal-700 underline hover:text-teal-800"
              >
                {children}
              </a>
            );
          },
          img: ({ src, alt }) => {
            if (typeof src !== "string" || !isSafeHttpUrl(src)) {
              return null;
            }
            return (
              <a
                href={src}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-teal-700 underline hover:text-teal-800"
              >
                <span>{alt || "External image link"}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export function BlockRenderer({ block }: { block: DossierBlock }) {
  switch (block.type) {
    case "MARKDOWN":
      return (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <FileText className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">
              {block.title}
            </h3>
          </div>
          <SafeMarkdown content={block.body} />
        </section>
      );

    case "KEY_VALUE":
      return (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <KeyRound className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">
              {block.title}
            </h3>
          </div>
          {block.items.length === 0 ? (
            <p className="text-sm text-slate-500">No entries recorded.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-4">Key</th>
                    <th className="py-2 pr-4">Value</th>
                    <th className="py-2">Env</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {block.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-4 font-medium text-slate-800">
                        {item.key}
                      </td>
                      <td className="py-2 pr-4 font-mono text-xs text-slate-700 break-all">
                        {item.value}
                      </td>
                      <td className="py-2">
                        {item.env ? (
                          <Badge variant="neutral" size="sm">
                            {item.env}
                          </Badge>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      );

    case "LINK_CARD": {
      const cat = LINK_CATEGORY_META[block.category];
      const safe = isSafeHttpUrl(block.url);
      let hostname = block.url;
      try {
        hostname = new URL(block.url).host;
      } catch {
        // Keep raw string fallback for display
      }

      return (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link2 className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {block.title}
                </h3>
                <Badge variant={cat.variant} size="sm">
                  {cat.label}
                </Badge>
              </div>
              {block.description && (
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  {block.description}
                </p>
              )}
              <p className="mt-1.5 truncate font-mono text-xs text-slate-500">
                {hostname}
              </p>
            </div>

            {safe && (
              <a
                href={block.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 transition-colors hover:border-teal-600 hover:text-teal-800"
              >
                <span>Open link</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </section>
      );
    }

    case "CONTACT":
      return (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Users className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">
              {block.title}
            </h3>
          </div>
          {block.items.length === 0 ? (
            <p className="text-sm text-slate-500">No contacts listed.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Role</th>
                    <th className="py-2 pr-4">Unit / Vendor</th>
                    <th className="py-2">Contact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {block.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-4 font-medium text-slate-900">
                        {item.name}
                      </td>
                      <td className="py-2 pr-4 text-slate-700">{item.role}</td>
                      <td className="py-2 pr-4 text-slate-600">
                        {item.unitOrVendor || "—"}
                      </td>
                      <td className="py-2 font-mono text-xs text-slate-700">
                        {item.contact || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      );

    case "MILESTONE":
      return (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Milestone className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">
              {block.title}
            </h3>
          </div>
          {block.items.length === 0 ? (
            <p className="text-sm text-slate-500">No milestones recorded.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {block.items.map((item, idx) => (
                <li
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500 tabular-nums">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.date}
                    </span>
                    <span className="font-medium text-slate-900">
                      {item.label}
                    </span>
                  </div>
                  {item.status && (
                    <Badge variant="neutral" size="sm">
                      {item.status}
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      );

    case "INCIDENT_NOTE":
      return (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <AlertTriangle
                className="h-4 w-4 text-amber-600"
                aria-hidden="true"
              />
              <h3 className="text-sm font-semibold text-slate-900">
                {block.title}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {block.ticketRef && (
                <Badge variant="warning" size="sm" className="font-mono">
                  {block.ticketRef}
                </Badge>
              )}
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {block.date}
              </span>
            </div>
          </div>

          <dl className="space-y-2.5 text-sm">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Issue
              </dt>
              <dd className="mt-0.5 text-slate-800 whitespace-pre-wrap">
                {block.issue}
              </dd>
            </div>
            {block.rca && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Root Cause (RCA)
                </dt>
                <dd className="mt-0.5 text-slate-700 whitespace-pre-wrap">
                  {block.rca}
                </dd>
              </div>
            )}
            {block.resolution && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Resolution
                </dt>
                <dd className="mt-0.5 text-slate-700 whitespace-pre-wrap">
                  {block.resolution}
                </dd>
              </div>
            )}
          </dl>
        </section>
      );
  }
}
