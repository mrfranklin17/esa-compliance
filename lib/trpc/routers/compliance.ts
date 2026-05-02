import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure } from "@/lib/trpc/init";
import { createServiceClient } from "@/lib/supabase/server";
import type { ComplianceStatus } from "@/types/database";

export const complianceRouter = createTRPCRouter({
  // All compliance items for the org, grouped by state program
  getChecklist: protectedProcedure.query(async ({ ctx }) => {
    const { data, error } = await ctx.supabase
      .from("compliance_items")
      .select(`
        id, status, notes, last_updated_at,
        compliance_requirements (
          id, name, description, requirement_type, applies_to,
          is_blocking, renewal_period_days, sort_order, metadata,
          state_esa_programs (
            id, state, name, slug, portal_name, portal_url
          )
        )
      `)
      .order("created_at");

    if (error) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: error.message });
    return data ?? [];
  }),

  // Summary counts per state program (for dashboard overview cards)
  getSummary: protectedProcedure.query(async ({ ctx }) => {
    const { data } = await ctx.supabase
      .from("compliance_items")
      .select(`
        status,
        compliance_requirements (
          is_blocking,
          state_esa_programs ( slug, state, name )
        )
      `);

    if (!data) return [];

    type ProgramSlug = string;
    const map = new Map<ProgramSlug, {
      slug: string;
      state: string;
      name: string;
      total: number;
      approved: number;
      blocking_incomplete: number;
    }>();

    for (const item of data) {
      const req = item.compliance_requirements as {
        is_blocking: boolean;
        state_esa_programs: { slug: string; state: string; name: string };
      } | null;
      if (!req?.state_esa_programs) continue;

      const prog = req.state_esa_programs;
      const existing = map.get(prog.slug) ?? {
        slug: prog.slug,
        state: prog.state,
        name: prog.name,
        total: 0,
        approved: 0,
        blocking_incomplete: 0,
      };

      existing.total++;
      if (item.status === "approved") existing.approved++;
      if (req.is_blocking && item.status !== "approved" && item.status !== "waived") {
        existing.blocking_incomplete++;
      }

      map.set(prog.slug, existing);
    }

    return Array.from(map.values());
  }),

  // Update status of a compliance item (+ write audit log)
  updateStatus: protectedProcedure
    .input(
      z.object({
        itemId: z.string().uuid(),
        status: z.enum(["not_started", "in_progress", "submitted", "approved", "expired", "waived"]),
        notes: z.string().max(2000).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Fetch current state for diff
      const { data: current } = await ctx.supabase
        .from("compliance_items")
        .select("status, notes, org_id")
        .eq("id", input.itemId)
        .single();

      if (!current) throw new TRPCError({ code: "NOT_FOUND" });

      const { error } = await ctx.supabase
        .from("compliance_items")
        .update({
          status: input.status,
          notes: input.notes ?? current.notes,
          last_updated_by: ctx.user.id,
          last_updated_at: new Date().toISOString(),
        })
        .eq("id", input.itemId);

      if (error) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: error.message });

      const service = await createServiceClient();
      await service.from("audit_log").insert({
        org_id: current.org_id,
        user_id: ctx.user.id,
        entity_type: "compliance_item",
        entity_id: input.itemId,
        action: "status_changed",
        diff: {
          from: { status: current.status, notes: current.notes },
          to: { status: input.status, notes: input.notes },
        },
      });

      return { ok: true };
    }),

  // Get state programs the org is enrolled in
  getEnrolledPrograms: protectedProcedure.query(async ({ ctx }) => {
    const { data } = await ctx.supabase
      .from("program_esa_enrollments")
      .select(`
        id, enrolled_at,
        state_esa_programs ( id, state, name, slug, portal_name, portal_url )
      `)
      .order("enrolled_at");

    return data ?? [];
  }),

  // Get all available state programs (for onboarding selector)
  listStatePrograms: protectedProcedure.query(async ({ ctx }) => {
    const { data } = await ctx.supabase
      .from("state_esa_programs")
      .select("id, state, name, slug, portal_name")
      .eq("is_active", true)
      .order("state");

    return data ?? [];
  }),
});
