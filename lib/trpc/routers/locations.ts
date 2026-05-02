import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure } from "@/lib/trpc/init";
import { createServiceClient } from "@/lib/supabase/server";

const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA",
  "KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT",
  "VA","WA","WV","WI","WY",
] as const;

const locationSchema = z.object({
  name: z.string().min(1).max(200),
  address_line1: z.string().min(1).max(300),
  address_line2: z.string().max(300).optional(),
  city: z.string().min(1).max(200),
  state: z.enum(US_STATES),
  zip: z.string().regex(/^\d{5}(-\d{4})?$/, "Invalid ZIP code"),
  is_primary: z.boolean().optional().default(false),
});

export const locationsRouter = createTRPCRouter({
  list: protectedProcedure.query(async ({ ctx }) => {
    const { data } = await ctx.supabase
      .from("locations")
      .select("*")
      .order("is_primary", { ascending: false })
      .order("name");

    return data ?? [];
  }),

  create: protectedProcedure
    .input(locationSchema)
    .mutation(async ({ ctx, input }) => {
      const service = await createServiceClient();

      const { data: membership } = await ctx.supabase
        .from("organization_users")
        .select("org_id")
        .eq("user_id", ctx.user.id)
        .not("accepted_at", "is", null)
        .single();

      if (!membership) throw new TRPCError({ code: "FORBIDDEN" });

      // If marking primary, clear existing primary first
      if (input.is_primary) {
        await service
          .from("locations")
          .update({ is_primary: false })
          .eq("org_id", membership.org_id);
      }

      const { data, error } = await service
        .from("locations")
        .insert({ ...input, org_id: membership.org_id })
        .select()
        .single();

      if (error || !data) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: error?.message });
      }

      await service.from("audit_log").insert({
        org_id: membership.org_id,
        user_id: ctx.user.id,
        entity_type: "location",
        entity_id: data.id,
        action: "created",
        diff: input,
      });

      return data;
    }),

  update: protectedProcedure
    .input(locationSchema.extend({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...fields } = input;
      const service = await createServiceClient();

      const { data: existing } = await ctx.supabase
        .from("locations")
        .select("org_id")
        .eq("id", id)
        .single();

      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });

      if (fields.is_primary) {
        await service
          .from("locations")
          .update({ is_primary: false })
          .eq("org_id", existing.org_id);
      }

      const { data, error } = await service
        .from("locations")
        .update(fields)
        .eq("id", id)
        .select()
        .single();

      if (error || !data) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: error?.message });
      }

      await service.from("audit_log").insert({
        org_id: existing.org_id,
        user_id: ctx.user.id,
        entity_type: "location",
        entity_id: id,
        action: "updated",
        diff: fields,
      });

      return data;
    }),
});
