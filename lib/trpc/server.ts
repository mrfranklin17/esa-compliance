import "server-only";
import { createCallerFactory, createTRPCContext } from "./init";
import { appRouter } from "./routers";

const createCaller = createCallerFactory(appRouter);

export const trpcServer = createCaller(createTRPCContext);
