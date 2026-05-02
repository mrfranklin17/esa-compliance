import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";

export const metadata = { title: "Set Up Your Organization – ESA Compliance Tracker" };

export default function OnboardingPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-start justify-center px-4 py-12">
      <div className="w-full max-w-2xl">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary mb-4">
            <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Set up your organization</h1>
          <p className="mt-1 text-sm text-gray-500">
            Takes 2 minutes. We&apos;ll generate your personalized compliance checklist.
          </p>
        </div>
        <OnboardingWizard />
      </div>
    </div>
  );
}
