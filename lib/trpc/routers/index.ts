import { createTRPCRouter } from "@/lib/trpc/init";
import { organizationsRouter } from "./organizations";
import { complianceRouter } from "./compliance";
import { locationsRouter } from "./locations";

export const appRouter = createTRPCRouter({
  organizations: organizationsRouter,
  compliance: complianceRouter,
  locations: locationsRouter,
});

export type AppRouter = typeof appRouter;
