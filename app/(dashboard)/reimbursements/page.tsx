export const metadata = { title: "Reimbursements – ESA Compliance Tracker" };

export default function ReimbursementsPage() {
  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Reimbursements</h1>
        <p className="mt-1 text-sm text-gray-500">
          Log, track, and reconcile reimbursement requests across state ESA portals.
        </p>
      </div>
      <div className="rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center">
        <svg className="w-10 h-10 text-gray-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
        <p className="text-sm font-medium text-gray-600">Reimbursement tracker — coming in Phase 3</p>
        <p className="text-xs text-gray-400 mt-1">
          Submit and track reimbursement requests, reconcile portal deposits against invoices.
        </p>
      </div>
    </div>
  );
}
