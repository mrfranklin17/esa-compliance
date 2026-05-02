// Database types matching the Supabase schema.
// In CI you'd generate this with: supabase gen types typescript --local

export type OrgType = "micro_school" | "private_school" | "tutor" | "therapy" | "curriculum";
export type OrgRole = "owner" | "admin" | "staff";
export type ComplianceStatus = "not_started" | "in_progress" | "submitted" | "approved" | "expired" | "waived";
export type RequirementType = "document" | "attestation" | "test" | "accreditation" | "background_check" | "insurance" | "registration";
export type AppliesTo = "organization" | "location" | "program" | "student";
export type ReimbursementStatus = "draft" | "submitted" | "processing" | "paid" | "rejected" | "partial";
export type InvoiceStatus = "draft" | "sent" | "paid" | "void";
export type AuditAction = "created" | "updated" | "deleted" | "status_changed" | "document_uploaded" | "document_accessed" | "member_invited" | "member_removed";

export interface Profile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Organization {
  id: string;
  name: string;
  type: OrgType;
  stripe_customer_id: string | null;
  subscription_status: string;
  onboarding_completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrganizationUser {
  id: string;
  org_id: string;
  user_id: string;
  role: OrgRole;
  invited_by: string | null;
  invited_at: string;
  accepted_at: string | null;
}

export interface Location {
  id: string;
  org_id: string;
  name: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  zip: string;
  is_primary: boolean;
  created_at: string;
  updated_at: string;
}

export interface Program {
  id: string;
  org_id: string;
  location_id: string | null;
  name: string;
  description: string | null;
  grade_range_low: number | null;
  grade_range_high: number | null;
  created_at: string;
  updated_at: string;
}

export interface StateEsaProgram {
  id: string;
  state: string;
  name: string;
  slug: string;
  portal_name: string | null;
  portal_url: string | null;
  is_active: boolean;
  launched_at: string | null;
  created_at: string;
}

export interface ComplianceRequirement {
  id: string;
  state_esa_program_id: string;
  name: string;
  description: string | null;
  requirement_type: RequirementType;
  applies_to: AppliesTo;
  is_blocking: boolean;
  renewal_period_days: number | null;
  sort_order: number;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ProgramEsaEnrollment {
  id: string;
  org_id: string;
  state_esa_program_id: string;
  enrolled_at: string;
}

export interface ComplianceItem {
  id: string;
  org_id: string;
  location_id: string | null;
  requirement_id: string;
  status: ComplianceStatus;
  notes: string | null;
  last_updated_by: string | null;
  last_updated_at: string | null;
  created_at: string;
}

export interface Document {
  id: string;
  org_id: string;
  compliance_item_id: string | null;
  display_name: string;
  storage_path: string;
  mime_type: string | null;
  file_size_bytes: number | null;
  expires_at: string | null;
  uploaded_by: string;
  uploaded_at: string;
}

export interface Family {
  id: string;
  org_id: string;
  parent_first_name: string;
  parent_last_name: string;
  email: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface Student {
  id: string;
  org_id: string;
  family_id: string | null;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  grade: number | null;
  created_at: string;
  updated_at: string;
}

export interface ReimbursementRequest {
  id: string;
  org_id: string;
  state_esa_program_id: string;
  period_start: string;
  period_end: string;
  amount_requested_cents: number;
  amount_received_cents: number | null;
  status: ReimbursementStatus;
  submitted_at: string | null;
  paid_at: string | null;
  portal_reference_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLogEntry {
  id: string;
  org_id: string | null;
  user_id: string | null;
  entity_type: string;
  entity_id: string | null;
  action: AuditAction;
  diff: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
}

// ─── Join types used in UI ────────────────────────────────────────────────────

export interface ComplianceItemWithRequirement extends ComplianceItem {
  compliance_requirements: ComplianceRequirement & {
    state_esa_programs: StateEsaProgram;
  };
}

export interface DocumentWithItem extends Document {
  compliance_items: (ComplianceItem & {
    compliance_requirements: ComplianceRequirement;
  }) | null;
}
