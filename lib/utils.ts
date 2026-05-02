import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { differenceInDays, parseISO, format } from "date-fns";
import type { ComplianceStatus } from "@/types/database";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date | null): string {
  if (!date) return "—";
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "MMM d, yyyy");
}

export function daysUntil(date: string | null): number | null {
  if (!date) return null;
  return differenceInDays(parseISO(date), new Date());
}

export function expirationLabel(expiresAt: string | null): {
  label: string;
  urgency: "ok" | "warning" | "danger" | "expired";
} {
  if (!expiresAt) return { label: "No expiration", urgency: "ok" };

  const days = daysUntil(expiresAt);
  if (days === null) return { label: "No expiration", urgency: "ok" };
  if (days < 0) return { label: `Expired ${Math.abs(days)}d ago`, urgency: "expired" };
  if (days <= 30) return { label: `Expires in ${days}d`, urgency: "danger" };
  if (days <= 60) return { label: `Expires in ${days}d`, urgency: "warning" };
  return { label: `Expires ${formatDate(expiresAt)}`, urgency: "ok" };
}

export function statusColor(status: ComplianceStatus): string {
  const map: Record<ComplianceStatus, string> = {
    not_started: "bg-gray-100 text-gray-700 border-gray-200",
    in_progress: "bg-blue-50 text-blue-700 border-blue-200",
    submitted: "bg-yellow-50 text-yellow-700 border-yellow-200",
    approved: "bg-green-50 text-green-700 border-green-200",
    expired: "bg-red-50 text-red-700 border-red-200",
    waived: "bg-purple-50 text-purple-700 border-purple-200",
  };
  return map[status];
}

export function statusDot(status: ComplianceStatus): string {
  const map: Record<ComplianceStatus, string> = {
    not_started: "bg-gray-400",
    in_progress: "bg-blue-500",
    submitted: "bg-yellow-500",
    approved: "bg-green-500",
    expired: "bg-red-500",
    waived: "bg-purple-400",
  };
  return map[status];
}

export function statusLabel(status: ComplianceStatus): string {
  const map: Record<ComplianceStatus, string> = {
    not_started: "Not Started",
    in_progress: "In Progress",
    submitted: "Submitted",
    approved: "Approved",
    expired: "Expired",
    waived: "Waived",
  };
  return map[status];
}

export function orgTypeLabel(type: string): string {
  const map: Record<string, string> = {
    micro_school: "Micro School",
    private_school: "Private School",
    tutor: "Tutor",
    therapy: "Therapy Provider",
    curriculum: "Curriculum Provider",
  };
  return map[type] ?? type;
}

export function pluralize(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}
