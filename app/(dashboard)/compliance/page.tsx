import { trpcServer } from "@/lib/trpc/server";
import { ComplianceDashboard } from "@/components/compliance/ComplianceDashboard";

export const metadata = { title: "Compliance – ESA Compliance Tracker" };

export default async function CompliancePage() {
  const [checklist, enrolledPrograms] = await Promise.all([
    trpcServer.compliance.getChecklist(),
    trpcServer.compliance.getEnrolledPrograms(),
  ]);

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Compliance</h1>
        <p className="mt-1 text-sm text-gray-500">
          Track your requirements for each state ESA program.
        </p>
      </div>
      <ComplianceDashboard checklist={checklist} enrolledPrograms={enrolledPrograms} />
    </div>
  );
}
