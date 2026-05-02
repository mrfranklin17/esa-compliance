import { trpcServer } from "@/lib/trpc/server";
import { cn, statusDot, pluralize } from "@/lib/utils";
import Link from "next/link";

export const metadata = { title: "Dashboard – ESA Compliance Tracker" };

export default async function DashboardPage() {
  const summary = await trpcServer.compliance.getSummary();

  const totalBlocking = summary.reduce((n, s) => n + s.blocking_incomplete, 0);

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Overview</h1>
        <p className="mt-1 text-sm text-gray-500">
          Your ESA compliance status across all enrolled programs.
        </p>
      </div>

      {totalBlocking > 0 && (
        <div className="mb-6 rounded-lg bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-3">
          <svg className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <div>
            <p className="text-sm font-medium text-red-800">
              {pluralize(totalBlocking, "blocking requirement")} incomplete
            </p>
            <p className="text-xs text-red-600 mt-0.5">
              These must be resolved before you can accept ESA students in the affected states.
            </p>
          </div>
        </div>
      )}

      {summary.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p className="text-sm">No state programs enrolled yet.</p>
          <Link href="/compliance" className="text-sm text-primary underline mt-2 inline-block">
            Set up compliance checklist
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {summary.map((prog) => {
            const pct = prog.total > 0 ? Math.round((prog.approved / prog.total) * 100) : 0;
            const readyToAccept = prog.blocking_incomplete === 0;

            return (
              <Link
                key={prog.slug}
                href={`/compliance?program=${prog.slug}`}
                className="block rounded-xl border border-gray-200 bg-white p-5 hover:shadow-sm transition-shadow"
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-bold bg-gray-100 text-gray-600">
                        {prog.state}
                      </span>
                      <span className="text-sm font-semibold text-gray-900">{prog.name}</span>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full",
                      readyToAccept
                        ? "bg-green-50 text-green-700"
                        : "bg-red-50 text-red-700"
                    )}
                  >
                    <span className={cn("w-1.5 h-1.5 rounded-full", readyToAccept ? "bg-green-500" : "bg-red-500")} />
                    {readyToAccept ? "Ready to accept students" : `${prog.blocking_incomplete} blocking`}
                  </span>
                </div>

                <div className="mb-2">
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>{prog.approved} of {prog.total} requirements complete</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        pct === 100 ? "bg-green-500" : pct >= 50 ? "bg-yellow-400" : "bg-red-400"
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
