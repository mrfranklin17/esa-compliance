"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { trpc } from "@/lib/trpc/client";
import { cn, statusLabel, statusColor, statusDot, formatDate } from "@/lib/utils";
import type { ComplianceStatus } from "@/types/database";

interface Item {
  id: string;
  status: ComplianceStatus;
  notes: string | null;
  last_updated_at: string | null;
  compliance_requirements: {
    id: string;
    name: string;
    description: string | null;
    requirement_type: string;
    applies_to: string;
    is_blocking: boolean;
    sort_order: number;
  };
}

const REQUIREMENT_TYPE_ICON: Record<string, React.ReactNode> = {
  document: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
  ),
  background_check: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2" />
    </svg>
  ),
  insurance: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  ),
  attestation: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
    </svg>
  ),
  registration: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>
  ),
  test: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
    </svg>
  ),
};

const STATUS_OPTIONS: ComplianceStatus[] = [
  "not_started",
  "in_progress",
  "submitted",
  "approved",
  "expired",
  "waived",
];

export function ComplianceItemCard({ item }: { item: Item }) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<ComplianceStatus>(item.status);
  const [notes, setNotes] = useState(item.notes ?? "");
  const router = useRouter();

  const updateStatus = trpc.compliance.updateStatus.useMutation({
    onSuccess: () => {
      setEditing(false);
      router.refresh();
    },
  });

  const req = item.compliance_requirements;

  async function handleSave() {
    await updateStatus.mutateAsync({
      itemId: item.id,
      status: selectedStatus,
      notes: notes || undefined,
    });
  }

  return (
    <div
      className={cn(
        "rounded-lg border bg-white transition-shadow",
        req.is_blocking && item.status !== "approved" && item.status !== "waived"
          ? "border-red-100"
          : "border-gray-200"
      )}
    >
      {/* Header row */}
      <div
        className="flex items-center gap-3 px-4 py-3 cursor-pointer select-none"
        onClick={() => setExpanded((v) => !v)}
      >
        <span className="text-gray-400 flex-shrink-0">
          {REQUIREMENT_TYPE_ICON[req.requirement_type] ?? REQUIREMENT_TYPE_ICON.document}
        </span>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-gray-900 truncate">{req.name}</span>
            {req.is_blocking && item.status !== "approved" && item.status !== "waived" && (
              <span className="inline-flex items-center text-xs font-medium text-red-600 bg-red-50 px-1.5 py-0.5 rounded">
                Blocking
              </span>
            )}
          </div>
          {item.last_updated_at && (
            <div className="text-xs text-gray-400 mt-0.5">
              Updated {formatDate(item.last_updated_at)}
            </div>
          )}
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border flex-shrink-0",
            statusColor(item.status)
          )}
        >
          <span className={cn("w-1.5 h-1.5 rounded-full", statusDot(item.status))} />
          {statusLabel(item.status)}
        </span>

        <svg
          className={cn("w-4 h-4 text-gray-400 flex-shrink-0 transition-transform", expanded && "rotate-180")}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {/* Expanded panel */}
      {expanded && (
        <div className="px-4 pb-4 border-t border-gray-100">
          {req.description && (
            <p className="text-sm text-gray-600 mt-3 mb-4 leading-relaxed">{req.description}</p>
          )}

          {!editing ? (
            <div className="space-y-3">
              {item.notes && (
                <div className="rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-600 italic">
                  &ldquo;{item.notes}&rdquo;
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => { e.stopPropagation(); setEditing(true); }}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  Update status
                </button>
                <span className="text-gray-300">·</span>
                <button
                  className="text-sm text-gray-400 hover:text-gray-600"
                  onClick={(e) => e.stopPropagation()}
                >
                  Upload document
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 space-y-3" onClick={(e) => e.stopPropagation()}>
              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1.5">Status</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {STATUS_OPTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSelectedStatus(s)}
                      className={cn(
                        "flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors",
                        selectedStatus === s
                          ? statusColor(s) + " border-current"
                          : "bg-white text-gray-500 border-gray-200 hover:border-gray-300"
                      )}
                    >
                      <span className={cn("w-1.5 h-1.5 rounded-full", statusDot(s))} />
                      {statusLabel(s)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1">Notes (optional)</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add context, portal reference numbers, next steps…"
                  rows={2}
                  className="w-full text-sm rounded-md border border-input bg-background px-3 py-2 placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleSave}
                  disabled={updateStatus.isPending}
                  className="text-sm font-medium bg-gray-900 text-white px-3 py-1.5 rounded-md hover:bg-gray-800 disabled:opacity-50"
                >
                  {updateStatus.isPending ? "Saving…" : "Save"}
                </button>
                <button
                  onClick={() => { setEditing(false); setSelectedStatus(item.status); setNotes(item.notes ?? ""); }}
                  className="text-sm text-gray-500 hover:text-gray-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
