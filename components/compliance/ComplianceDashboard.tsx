"use client";

import { useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { cn, statusLabel, statusColor, statusDot } from "@/lib/utils";
import { ComplianceItemCard } from "./ComplianceItemCard";
import type { ComplianceStatus } from "@/types/database";

interface Requirement {
  id: string;
  name: string;
  description: string | null;
  requirement_type: string;
  applies_to: string;
  is_blocking: boolean;
  sort_order: number;
  state_esa_programs: {
    id: string;
    state: string;
    name: string;
    slug: string;
    portal_name: string | null;
    portal_url: string | null;
  };
}

interface ChecklistItem {
  id: string;
  status: ComplianceStatus;
  notes: string | null;
  last_updated_at: string | null;
  compliance_requirements: Requirement;
}

interface EnrolledProgram {
  id: string;
  enrolled_at: string;
  state_esa_programs: {
    id: string;
    state: string;
    name: string;
    slug: string;
    portal_name: string | null;
    portal_url: string | null;
  } | null;
}

interface Props {
  checklist: ChecklistItem[];
  enrolledPrograms: EnrolledProgram[];
}

const STATUS_FILTER_OPTIONS: { value: ComplianceStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "not_started", label: "Not Started" },
  { value: "in_progress", label: "In Progress" },
  { value: "submitted", label: "Submitted" },
  { value: "approved", label: "Approved" },
  { value: "expired", label: "Expired" },
];

export function ComplianceDashboard({ checklist, enrolledPrograms }: Props) {
  const searchParams = useSearchParams();
  const router = useRouter();

  const programs = enrolledPrograms
    .filter((e) => e.state_esa_programs != null)
    .map((e) => e.state_esa_programs!);

  const initialSlug = searchParams.get("program") ?? programs[0]?.slug ?? "";
  const [activeSlug, setActiveSlug] = useState(initialSlug);
  const [statusFilter, setStatusFilter] = useState<ComplianceStatus | "all">("all");

  const activeProgram = programs.find((p) => p.slug === activeSlug);

  const items = checklist.filter(
    (item) => item.compliance_requirements.state_esa_programs.slug === activeSlug
  );

  const filtered =
    statusFilter === "all" ? items : items.filter((i) => i.status === statusFilter);

  const sorted = [...filtered].sort(
    (a, b) => a.compliance_requirements.sort_order - b.compliance_requirements.sort_order
  );

  const blockingIncomplete = items.filter(
    (i) => i.compliance_requirements.is_blocking && i.status !== "approved" && i.status !== "waived"
  ).length;

  function handleTabChange(slug: string) {
    setActiveSlug(slug);
    setStatusFilter("all");
    const params = new URLSearchParams(searchParams.toString());
    params.set("program", slug);
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  if (programs.length === 0) {
    return (
      <div className="text-center py-16 text-gray-500">
        <p className="text-sm">No ESA programs enrolled. Complete onboarding to generate your checklist.</p>
      </div>
    );
  }

  return (
    <div>
      {/* Program tabs */}
      <div className="flex gap-1 mb-6 border-b border-gray-200">
        {programs.map((p) => {
          const progItems = checklist.filter(
            (i) => i.compliance_requirements.state_esa_programs.slug === p.slug
          );
          const approved = progItems.filter((i) => i.status === "approved").length;
          const blocking = progItems.filter(
            (i) => i.compliance_requirements.is_blocking && i.status !== "approved" && i.status !== "waived"
          ).length;

          return (
            <button
              key={p.slug}
              onClick={() => handleTabChange(p.slug)}
              className={cn(
                "flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px",
                activeSlug === p.slug
                  ? "border-gray-900 text-gray-900"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              )}
            >
              <span className="inline-flex items-center justify-center w-5 h-5 rounded text-xs font-bold bg-gray-100 text-gray-500">
                {p.state}
              </span>
              <span className="hidden sm:inline">{p.name}</span>
              <span className="sm:hidden">{p.slug.toUpperCase().slice(0, 5)}</span>
              {blocking > 0 && (
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-red-500 text-white text-xs">
                  {blocking}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active program header */}
      {activeProgram && (
        <div className="mb-5 flex items-center justify-between">
          <div>
            {blockingIncomplete > 0 ? (
              <p className="text-sm text-red-600 font-medium">
                {blockingIncomplete} blocking requirement{blockingIncomplete !== 1 ? "s" : ""} incomplete
                — you cannot yet accept ESA students in this program
              </p>
            ) : (
              <p className="text-sm text-green-600 font-medium">
                All blocking requirements complete — ready to accept ESA students
              </p>
            )}
          </div>
          {activeProgram.portal_url && (
            <a
              href={activeProgram.portal_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1"
            >
              {activeProgram.portal_name ?? "Portal"}
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          )}
        </div>
      )}

      {/* Status filter pills */}
      <div className="flex gap-2 flex-wrap mb-5">
        {STATUS_FILTER_OPTIONS.map((opt) => {
          const count = opt.value === "all"
            ? items.length
            : items.filter((i) => i.status === opt.value).length;
          if (opt.value !== "all" && count === 0) return null;
          return (
            <button
              key={opt.value}
              onClick={() => setStatusFilter(opt.value)}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors border",
                statusFilter === opt.value
                  ? "bg-gray-900 text-white border-gray-900"
                  : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
              )}
            >
              {opt.value !== "all" && (
                <span className={cn("w-1.5 h-1.5 rounded-full", statusFilter === opt.value ? "bg-white" : statusDot(opt.value as ComplianceStatus))} />
              )}
              {opt.label}
              <span className={cn(
                "ml-0.5",
                statusFilter === opt.value ? "text-gray-300" : "text-gray-400"
              )}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Checklist items */}
      {sorted.length === 0 ? (
        <div className="text-center py-12 text-gray-400 text-sm">
          No requirements match this filter.
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map((item) => (
            <ComplianceItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
