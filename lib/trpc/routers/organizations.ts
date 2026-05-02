import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure } from "@/lib/trpc/init";
import { createServiceClient } from "@/lib/supabase/server";

export const organizationsRouter = createTRPCRouter({
  // Get the current user's organization (first org where they have accepted membership)
  getCurrent: protectedProcedure.query(async ({ ctx }) => {
    const { data, error } = await ctx.supabase
      .from("organization_users")
      .select(`
        role,
        accepted_at,
        organizations (
          id, name, type, subscription_status, onboarding_completed_at
        )
      `)
      .eq("user_id", ctx.user.id)
      .not("accepted_at", "is", null)
      .order("accepted_at", { ascending: true })
      .limit(1)
      .single();

    if (error || !data) return null;
    return {
      ...data.organizations,
      role: data.role,
    } as NonNullable<typeof data.organizations> & { role: string };
  }),

  // Create org + owner membership atomically (called from onboarding step 1)
  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(200),
        type: z.enum(["micro_school", "private_school", "tutor", "therapy", "curriculum"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Use service client to bypass org INSERT policy during onboarding
      const service = await createServiceClient();

      const { data: org, error: orgErr } = await service
        .from("organizations")
        .insert({ name: input.name, type: input.type })
        .select()
        .single();

      if (orgErr || !org) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: orgErr?.message });
      }

      const { error: memberErr } = await service
        .from("organization_users")
        .insert({
          org_id: org.id,
          user_id: ctx.user.id,
          role: "owner",
          accepted_at: new Date().toISOString(),
        });

      if (memberErr) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: memberErr.message });
      }

      // Audit log
      await service.from("audit_log").insert({
        org_id: org.id,
        user_id: ctx.user.id,
        entity_type: "organization",
        entity_id: org.id,
        action: "created",
        diff: { name: input.name, type: input.type },
      });

      return org;
    }),

  // Enroll org in state ESA programs and generate compliance items
  enrollInPrograms: protectedProcedure
    .input(z.object({ slugs: z.array(z.string()).min(1) }))
    .mutation(async ({ ctx, input }) => {
      const service = await createServiceClient();

      // Resolve org
      const { data: membership } = await ctx.supabase
        .from("organization_users")
        .select("org_id")
        .eq("user_id", ctx.user.id)
        .not("accepted_at", "is", null)
        .single();

      if (!membership) throw new TRPCError({ code: "FORBIDDEN" });
      const orgId = membership.org_id;

      // Fetch the selected state programs
      const { data: programs, error: progErr } = await service
        .from("state_esa_programs")
        .select("id, slug")
        .in("slug", input.slugs);

      if (progErr || !programs?.length) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "No matching programs found" });
      }

      for (const program of programs) {
        // Upsert enrollment
        await service
          .from("program_esa_enrollments")
          .upsert({ org_id: orgId, state_esa_program_id: program.id }, { onConflict: "org_id,state_esa_program_id" });

        // Fetch requirements for this program
        const { data: requirements } = await service
          .from("compliance_requirements")
          .select("id")
          .eq("state_esa_program_id", program.id);

        if (!requirements?.length) continue;

        // Create compliance items (ignore conflicts — items may already exist)
        const items = requirements.map((req) => ({
          org_id: orgId,
          requirement_id: req.id,
          status: "not_started" as const,
        }));

        await service
          .from("compliance_items")
          .upsert(items, { onConflict: "org_id,requirement_id", ignoreDuplicates: true });
      }

      await service.from("audit_log").insert({
        org_id: orgId,
        user_id: ctx.user.id,
        entity_type: "program_esa_enrollment",
        action: "created",
        diff: { slugs: input.slugs },
      });

      return { ok: true };
    }),

  // Complete onboarding
  completeOnboarding: protectedProcedure.mutation(async ({ ctx }) => {
    const service = await createServiceClient();

    const { data: membership } = await ctx.supabase
      .from("organization_users")
      .select("org_id")
      .eq("user_id", ctx.user.id)
      .not("accepted_at", "is", null)
      .single();

    if (!membership) throw new TRPCError({ code: "FORBIDDEN" });

    await service
      .from("organizations")
      .update({ onboarding_completed_at: new Date().toISOString() })
      .eq("id", membership.org_id);

    return { ok: true };
  }),

  // List team members
  listMembers: protectedProcedure.query(async ({ ctx }) => {
    const { data } = await ctx.supabase
      .from("organization_users")
      .select(`
        id, role, invited_at, accepted_at,
        profiles ( id, full_name, avatar_url )
      `)
      .order("invited_at");

    return data ?? [];
  }),
});
