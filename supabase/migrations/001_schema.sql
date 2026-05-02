-- ESA Compliance Tracker — core schema
-- Run order: 001 → 002 (RLS) → seed

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── Enums ────────────────────────────────────────────────────────────────────

CREATE TYPE org_type AS ENUM (
  'micro_school',
  'private_school',
  'tutor',
  'therapy',
  'curriculum'
);

CREATE TYPE org_role AS ENUM (
  'owner',
  'admin',
  'staff'
);

CREATE TYPE compliance_status AS ENUM (
  'not_started',
  'in_progress',
  'submitted',
  'approved',
  'expired',
  'waived'
);

CREATE TYPE requirement_type AS ENUM (
  'document',
  'attestation',
  'test',
  'accreditation',
  'background_check',
  'insurance',
  'registration'
);

CREATE TYPE applies_to AS ENUM (
  'organization',
  'location',
  'program',
  'student'
);

CREATE TYPE reimbursement_status AS ENUM (
  'draft',
  'submitted',
  'processing',
  'paid',
  'rejected',
  'partial'
);

CREATE TYPE invoice_status AS ENUM (
  'draft',
  'sent',
  'paid',
  'void'
);

CREATE TYPE audit_action AS ENUM (
  'created',
  'updated',
  'deleted',
  'status_changed',
  'document_uploaded',
  'document_accessed',
  'member_invited',
  'member_removed'
);

-- ─── User profiles ─────────────────────────────────────────────────────────────

CREATE TABLE profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name   TEXT,
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Organizations ─────────────────────────────────────────────────────────────

CREATE TABLE organizations (
  id                       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name                     TEXT NOT NULL,
  type                     org_type NOT NULL,
  stripe_customer_id       TEXT,
  subscription_status      TEXT NOT NULL DEFAULT 'trialing',
  onboarding_completed_at  TIMESTAMPTZ,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE organization_users (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id       UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role         org_role NOT NULL DEFAULT 'staff',
  invited_by   UUID REFERENCES auth.users(id),
  invited_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at  TIMESTAMPTZ,
  UNIQUE(org_id, user_id)
);

-- ─── Locations ─────────────────────────────────────────────────────────────────

CREATE TABLE locations (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id         UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  address_line1  TEXT NOT NULL,
  address_line2  TEXT,
  city           TEXT NOT NULL,
  state          CHAR(2) NOT NULL,
  zip            TEXT NOT NULL,
  is_primary     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Programs ──────────────────────────────────────────────────────────────────

CREATE TABLE programs (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  location_id      UUID REFERENCES locations(id) ON DELETE SET NULL,
  name             TEXT NOT NULL,
  description      TEXT,
  grade_range_low  SMALLINT,
  grade_range_high SMALLINT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── State ESA programs (reference data, seeded from YAML) ────────────────────

CREATE TABLE state_esa_programs (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  state        CHAR(2) NOT NULL,
  name         TEXT NOT NULL,
  slug         TEXT UNIQUE NOT NULL,
  portal_name  TEXT,
  portal_url   TEXT,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  launched_at  DATE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Compliance requirements (reference data, seeded from YAML) ───────────────

CREATE TABLE compliance_requirements (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  state_esa_program_id  UUID NOT NULL REFERENCES state_esa_programs(id) ON DELETE CASCADE,
  name                  TEXT NOT NULL,
  description           TEXT,
  requirement_type      requirement_type NOT NULL,
  applies_to            applies_to NOT NULL DEFAULT 'organization',
  is_blocking           BOOLEAN NOT NULL DEFAULT TRUE,
  renewal_period_days   INTEGER,   -- NULL = one-time, 365 = annual, etc.
  sort_order            INTEGER NOT NULL DEFAULT 0,
  metadata              JSONB NOT NULL DEFAULT '{}',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Tenant: ESA program enrollments per org ──────────────────────────────────

CREATE TABLE program_esa_enrollments (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id                UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  state_esa_program_id  UUID NOT NULL REFERENCES state_esa_programs(id),
  enrolled_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(org_id, state_esa_program_id)
);

-- ─── Tenant: compliance item status per requirement per org ───────────────────

CREATE TABLE compliance_items (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id           UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  location_id      UUID REFERENCES locations(id) ON DELETE CASCADE,
  requirement_id   UUID NOT NULL REFERENCES compliance_requirements(id),
  status           compliance_status NOT NULL DEFAULT 'not_started',
  notes            TEXT,
  last_updated_by  UUID REFERENCES auth.users(id),
  last_updated_at  TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(org_id, requirement_id)
);

-- ─── Documents ─────────────────────────────────────────────────────────────────

CREATE TABLE documents (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id              UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  compliance_item_id  UUID REFERENCES compliance_items(id) ON DELETE SET NULL,
  display_name        TEXT NOT NULL,
  storage_path        TEXT NOT NULL,  -- path in Supabase Storage (never public)
  mime_type           TEXT,
  file_size_bytes     BIGINT,
  expires_at          DATE,
  uploaded_by         UUID NOT NULL REFERENCES auth.users(id),
  uploaded_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Families & Students ───────────────────────────────────────────────────────

CREATE TABLE families (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id            UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  parent_first_name TEXT NOT NULL,
  parent_last_name  TEXT NOT NULL,
  email             TEXT,
  phone             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE students (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id        UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  family_id     UUID REFERENCES families(id) ON DELETE SET NULL,
  first_name    TEXT NOT NULL,
  last_name     TEXT NOT NULL,
  date_of_birth DATE,
  grade         SMALLINT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE student_esa_enrollments (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id                UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  student_id            UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  state_esa_program_id  UUID NOT NULL REFERENCES state_esa_programs(id),
  award_amount_cents    INTEGER,
  tier                  TEXT,
  portal_student_id     TEXT,  -- state portal reference, never SSN
  effective_date        DATE,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Invoices ──────────────────────────────────────────────────────────────────

CREATE TABLE invoices (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id        UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  student_id    UUID REFERENCES students(id) ON DELETE SET NULL,
  period_start  DATE NOT NULL,
  period_end    DATE NOT NULL,
  amount_cents  INTEGER NOT NULL,
  status        invoice_status NOT NULL DEFAULT 'draft',
  issued_at     TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Reimbursements ────────────────────────────────────────────────────────────

CREATE TABLE reimbursement_requests (
  id                       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id                   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  state_esa_program_id     UUID NOT NULL REFERENCES state_esa_programs(id),
  period_start             DATE NOT NULL,
  period_end               DATE NOT NULL,
  amount_requested_cents   INTEGER NOT NULL,
  amount_received_cents    INTEGER,
  status                   reimbursement_status NOT NULL DEFAULT 'draft',
  submitted_at             TIMESTAMPTZ,
  paid_at                  TIMESTAMPTZ,
  portal_reference_id      TEXT,
  notes                    TEXT,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE reimbursement_invoice_links (
  reimbursement_id  UUID NOT NULL REFERENCES reimbursement_requests(id) ON DELETE CASCADE,
  invoice_id        UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  PRIMARY KEY (reimbursement_id, invoice_id)
);

-- ─── Audit log (append-only) ──────────────────────────────────────────────────

CREATE TABLE audit_log (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id       UUID REFERENCES organizations(id) ON DELETE SET NULL,
  user_id      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  entity_type  TEXT NOT NULL,
  entity_id    UUID,
  action       audit_action NOT NULL,
  diff         JSONB,
  ip_address   INET,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Indexes ───────────────────────────────────────────────────────────────────

CREATE INDEX idx_org_users_org_id        ON organization_users(org_id);
CREATE INDEX idx_org_users_user_id       ON organization_users(user_id);
CREATE INDEX idx_locations_org_id        ON locations(org_id);
CREATE INDEX idx_programs_org_id         ON programs(org_id);
CREATE INDEX idx_enrollments_org_id      ON program_esa_enrollments(org_id);
CREATE INDEX idx_compliance_items_org    ON compliance_items(org_id);
CREATE INDEX idx_compliance_items_req    ON compliance_items(requirement_id);
CREATE INDEX idx_compliance_items_status ON compliance_items(status);
CREATE INDEX idx_documents_org_id        ON documents(org_id);
CREATE INDEX idx_documents_expires_at    ON documents(expires_at);
CREATE INDEX idx_documents_item         ON documents(compliance_item_id);
CREATE INDEX idx_students_org_id         ON students(org_id);
CREATE INDEX idx_audit_log_org_id        ON audit_log(org_id);
CREATE INDEX idx_audit_log_entity        ON audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_log_created_at    ON audit_log(created_at);
CREATE INDEX idx_reimbursements_org_id   ON reimbursement_requests(org_id);

-- ─── updated_at trigger ────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at          BEFORE UPDATE ON profiles              FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_organizations_updated_at     BEFORE UPDATE ON organizations         FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_locations_updated_at         BEFORE UPDATE ON locations             FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_programs_updated_at          BEFORE UPDATE ON programs              FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_families_updated_at          BEFORE UPDATE ON families              FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_students_updated_at          BEFORE UPDATE ON students              FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_invoices_updated_at          BEFORE UPDATE ON invoices              FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_reimbursements_updated_at    BEFORE UPDATE ON reimbursement_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── Auto-create profile on signup ────────────────────────────────────────────

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
