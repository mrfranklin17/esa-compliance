export const metadata = { title: "Students – ESA Compliance Tracker" };

export default function StudentsPage() {
  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Students</h1>
        <p className="mt-1 text-sm text-gray-500">
          Track enrolled students, ESA program participation, and award amounts.
        </p>
      </div>
      <div className="rounded-xl border border-dashed border-gray-300 bg-white p-12 text-center">
        <svg className="w-10 h-10 text-gray-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
        <p className="text-sm font-medium text-gray-600">Student roster — coming in Phase 2</p>
        <p className="text-xs text-gray-400 mt-1">
          Manage families, student ESA enrollments, award tiers, and link to invoices.
        </p>
      </div>
    </div>
  );
}
