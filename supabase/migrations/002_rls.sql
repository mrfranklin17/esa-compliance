-- Row Level Security policies
-- Every tenant table is scoped by org membership via organization_users.

-- ─── Helper: resolve caller's org ─────────────────────────────────────────────
-- Returns the org_id for the currently authenticated user (first org found).
-- In a single-org-per-user model this is unambiguous; for multi-org we'd add
-- context-switching logic here later.

CREATE OR REPLACE FUNCTION current_org_id()
RETURNS UUID LANGUAGE SQL STABLE SECURITY DEFINER AS $$
  SELECT org_id
  FROM organization_users
  WHERE user_id = auth.uid()
    AND accepted_at IS NOT NULL
  LIMIT 1;
$$;

-- Role check helpers
CREATE OR REPLACE FUNCTION current_org_role()
RETURNS org_role LANGUAGE SQL STABLE SECURITY DEFINER AS $$
  SELECT role
  FROM organization_users
  WHERE user_id = auth.uid()
    AND org_id = current_org_id()
  LIMIT 1;
$$;

-- True if the current user is owner or admin in their org
CREATE OR REPLACE FUNCTION is_org_admin()
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER AS $$
  SELECT current_org_role() IN ('owner', 'admin');
$$;

-- ─── Profiles ─────────────────────────────────────────────────────────────────

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles: own read"   ON profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "profiles: own write"  ON profiles FOR UPDATE USING (id = auth.uid());
CREATE POLICY "profiles: own insert" ON profiles FOR INSERT WITH CHECK (id = auth.uid());

-- ─── Organizations ─────────────────────────────────────────────────────────────

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "orgs: member read" ON organizations FOR SELECT
  USING (id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));

CREATE POLICY "orgs: admin update" ON organizations FOR UPDATE
  USING (id IN (
    SELECT org_id FROM organization_users
    WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
  ));

-- INSERT allowed without RLS check; the onboarding server action inserts the
-- org and immediately inserts the owner row in the same transaction.
CREATE POLICY "orgs: insert" ON organizations FOR INSERT WITH CHECK (TRUE);

-- ─── Organization users ────────────────────────────────────────────────────────

ALTER TABLE organization_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org_users: member read" ON organization_users FOR SELECT
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));

CREATE POLICY "org_users: admin invite" ON organization_users FOR INSERT
  WITH CHECK (
    -- admins/owners can add members to their org
    org_id IN (
      SELECT org_id FROM organization_users
      WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
    )
    -- or it's the user joining their own org during onboarding
    OR user_id = auth.uid()
  );

CREATE POLICY "org_users: owner role change" ON organization_users FOR UPDATE
  USING (org_id IN (
    SELECT org_id FROM organization_users
    WHERE user_id = auth.uid() AND role = 'owner'
  ));

CREATE POLICY "org_users: owner remove" ON organization_users FOR DELETE
  USING (
    org_id IN (
      SELECT org_id FROM organization_users
      WHERE user_id = auth.uid() AND role = 'owner'
    )
    AND user_id != auth.uid()  -- owners cannot remove themselves
  );

-- ─── Locations ─────────────────────────────────────────────────────────────────

ALTER TABLE locations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "locations: member read"   ON locations FOR SELECT
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));
CREATE POLICY "locations: member insert" ON locations FOR INSERT
  WITH CHECK (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));
CREATE POLICY "locations: member update" ON locations FOR UPDATE
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));
CREATE POLICY "locations: admin delete"  ON locations FOR DELETE
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid() AND role IN ('owner','admin')));

-- ─── Programs ──────────────────────────────────────────────────────────────────

ALTER TABLE programs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "programs: member read"   ON programs FOR SELECT
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));
CREATE POLICY "programs: member insert" ON programs FOR INSERT
  WITH CHECK (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));
CREATE POLICY "programs: member update" ON programs FOR UPDATE
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));
CREATE POLICY "programs: admin delete"  ON programs FOR DELETE
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid() AND role IN ('owner','admin')));

-- ─── Reference data (public read, no tenant write) ────────────────────────────

ALTER TABLE state_esa_programs    ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_requirements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "state_programs: public read"   ON state_esa_programs      FOR SELECT USING (TRUE);
CREATE POLICY "compliance_req: public read"   ON compliance_requirements FOR SELECT USING (TRUE);

-- ─── Program ESA enrollments ───────────────────────────────────────────────────

ALTER TABLE program_esa_enrollments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "enrollments: member read"   ON program_esa_enrollments FOR SELECT
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));
CREATE POLICY "enrollments: member insert" ON program_esa_enrollments FOR INSERT
  WITH CHECK (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));
CREATE POLICY "enrollments: admin delete"  ON program_esa_enrollments FOR DELETE
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid() AND role IN ('owner','admin')));

-- ─── Compliance items ──────────────────────────────────────────────────────────

ALTER TABLE compliance_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "compliance_items: member read"   ON compliance_items FOR SELECT
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));
CREATE POLICY "compliance_items: member insert" ON compliance_items FOR INSERT
  WITH CHECK (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));
CREATE POLICY "compliance_items: member update" ON compliance_items FOR UPDATE
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));

-- ─── Documents ─────────────────────────────────────────────────────────────────

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "documents: member read"   ON documents FOR SELECT
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));
CREATE POLICY "documents: member insert" ON documents FOR INSERT
  WITH CHECK (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));
CREATE POLICY "documents: admin delete"  ON documents FOR DELETE
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid() AND role IN ('owner','admin')));

-- ─── Families ──────────────────────────────────────────────────────────────────

ALTER TABLE families ENABLE ROW LEVEL SECURITY;

CREATE POLICY "families: member all" ON families FOR ALL
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()))
  WITH CHECK (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));

-- ─── Students ──────────────────────────────────────────────────────────────────

ALTER TABLE students ENABLE ROW LEVEL SECURITY;

CREATE POLICY "students: member all" ON students FOR ALL
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()))
  WITH CHECK (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));

-- ─── Student ESA enrollments ───────────────────────────────────────────────────

ALTER TABLE student_esa_enrollments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "student_esa: member all" ON student_esa_enrollments FOR ALL
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()))
  WITH CHECK (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));

-- ─── Invoices ──────────────────────────────────────────────────────────────────

ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "invoices: member all" ON invoices FOR ALL
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()))
  WITH CHECK (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));

-- ─── Reimbursement requests ────────────────────────────────────────────────────

ALTER TABLE reimbursement_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reimbursements: member all" ON reimbursement_requests FOR ALL
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()))
  WITH CHECK (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));

ALTER TABLE reimbursement_invoice_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reimb_links: member all" ON reimbursement_invoice_links FOR ALL
  USING (
    reimbursement_id IN (
      SELECT id FROM reimbursement_requests
      WHERE org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid())
    )
  );

-- ─── Audit log (INSERT only — no UPDATE or DELETE policies defined) ───────────

ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "audit_log: member read" ON audit_log FOR SELECT
  USING (org_id IN (SELECT org_id FROM organization_users WHERE user_id = auth.uid()));

CREATE POLICY "audit_log: authenticated insert" ON audit_log FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Intentionally no UPDATE or DELETE policies: audit records are immutable.
