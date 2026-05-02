/**
 * Seed script: loads state ESA programs and compliance requirements from YAML
 * into the database. Safe to re-run (upsert by slug).
 *
 * Usage: npm run seed
 * Requires SUPABASE_SERVICE_ROLE_KEY in .env.local (bypasses RLS)
 */
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import yaml from "js-yaml";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

interface Requirement {
  slug: string;
  name: string;
  description: string;
  type: string;
  applies_to: string;
  is_blocking: boolean;
  renewal_period_days: number | null;
  sort_order: number;
  metadata?: Record<string, unknown>;
}

interface SingleProgram {
  id: string;
  state: string;
  name: string;
  portal_name: string;
  portal_url: string;
  is_active: boolean;
  launched_at: string;
  requirements: Requirement[];
}

interface MultiProgramFile {
  programs: SingleProgram[];
}

async function upsertProgram(program: SingleProgram) {
  const { data: esp, error: progErr } = await supabase
    .from("state_esa_programs")
    .upsert(
      {
        state: program.state,
        name: program.name,
        slug: program.id,
        portal_name: program.portal_name,
        portal_url: program.portal_url,
        is_active: program.is_active,
        launched_at: program.launched_at,
      },
      { onConflict: "slug" }
    )
    .select("id")
    .single();

  if (progErr || !esp) {
    console.error(`Failed to upsert program ${program.id}:`, progErr);
    return;
  }

  for (const req of program.requirements) {
    const { error: reqErr } = await supabase
      .from("compliance_requirements")
      .upsert(
        {
          state_esa_program_id: esp.id,
          name: req.name,
          description: req.description?.trim() ?? null,
          requirement_type: req.type,
          applies_to: req.applies_to,
          is_blocking: req.is_blocking,
          renewal_period_days: req.renewal_period_days ?? null,
          sort_order: req.sort_order,
          metadata: req.metadata ?? {},
        },
        // Requirements don't have a natural unique slug in the DB yet;
        // upsert on (state_esa_program_id, name) to keep re-runs idempotent.
        { onConflict: "state_esa_program_id,name" }
      );

    if (reqErr) {
      console.error(`  Failed to upsert requirement "${req.name}":`, reqErr);
    } else {
      console.log(`  ✓ ${req.name}`);
    }
  }
}

async function main() {
  const seedDir = path.join(process.cwd(), "supabase/seed");
  const files = ["az_esa.yaml", "fl_fes.yaml", "tx_tefa.yaml"];

  for (const file of files) {
    const content = fs.readFileSync(path.join(seedDir, file), "utf8");
    const data = yaml.load(content) as SingleProgram | MultiProgramFile;

    const programs: SingleProgram[] =
      "programs" in data ? data.programs : [data as SingleProgram];

    for (const program of programs) {
      console.log(`\nSeeding: ${program.name}`);
      await upsertProgram(program);
    }
  }

  console.log("\nSeed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
