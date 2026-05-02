"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { trpc } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type OrgType = "micro_school" | "private_school" | "tutor" | "therapy" | "curriculum";

const ORG_TYPES: { value: OrgType; label: string; description: string }[] = [
  { value: "micro_school", label: "Micro School", description: "Small learning community, typically under 15 students" },
  { value: "private_school", label: "Private School", description: "Traditional private or faith-based school" },
  { value: "tutor", label: "Tutor / Learning Center", description: "Individual or group tutoring services" },
  { value: "therapy", label: "Therapy Provider", description: "OT, PT, SLP, ABA, mental health, or other therapy" },
  { value: "curriculum", label: "Curriculum Provider", description: "Educational materials, software, or curriculum products" },
];

const STATE_PROGRAMS = [
  { slug: "az-esa", state: "AZ", label: "Arizona ESA", description: "ADE Empowerment Scholarship Account" },
  { slug: "fl-fes-eo", state: "FL", label: "Florida FES-EO", description: "Family Empowerment Scholarship – Educational Options" },
  { slug: "fl-fes-ua", state: "FL", label: "Florida FES-UA", description: "Family Empowerment Scholarship – Unique Abilities (IEP/disability)" },
  { slug: "tx-tefa", state: "TX", label: "Texas TEFA", description: "Texas Education Freedom Accounts" },
];

const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA",
  "KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT",
  "VA","WA","WV","WI","WY",
];

function StepIndicator({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center gap-2 mb-8">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className="flex items-center gap-2">
          <div
            className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors",
              i < current
                ? "bg-primary text-white"
                : i === current
                ? "bg-primary text-white ring-2 ring-primary ring-offset-2"
                : "bg-gray-200 text-gray-500"
            )}
          >
            {i < current ? (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              i + 1
            )}
          </div>
          {i < total - 1 && (
            <div className={cn("h-0.5 w-12", i < current ? "bg-primary" : "bg-gray-200")} />
          )}
        </div>
      ))}
    </div>
  );
}

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Step 0 state
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState<OrgType | null>(null);

  // Step 1 state
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);

  // Step 2 state
  const [locationName, setLocationName] = useState("");
  const [address1, setAddress1] = useState("");
  const [address2, setAddress2] = useState("");
  const [city, setCity] = useState("");
  const [locationState, setLocationState] = useState("");
  const [zip, setZip] = useState("");

  const createOrg = trpc.organizations.create.useMutation();
  const enrollPrograms = trpc.organizations.enrollInPrograms.useMutation();
  const createLocation = trpc.locations.create.useMutation();
  const completeOnboarding = trpc.organizations.completeOnboarding.useMutation();

  async function handleStep0() {
    if (!orgName.trim() || !orgType) return;
    setError(null);
    try {
      await createOrg.mutateAsync({ name: orgName.trim(), type: orgType });
      setStep(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  async function handleStep1() {
    if (!selectedSlugs.length) return;
    setError(null);
    try {
      await enrollPrograms.mutateAsync({ slugs: selectedSlugs });
      // Pre-fill location name
      if (!locationName) setLocationName(`${orgName} – Primary Location`);
      setStep(2);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  async function handleStep2(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createLocation.mutateAsync({
        name: locationName,
        address_line1: address1,
        address_line2: address2 || undefined,
        city,
        state: locationState as never,
        zip,
        is_primary: true,
      });
      await completeOnboarding.mutateAsync();
      router.push("/dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  const STEPS = ["Your organization", "ESA programs", "Primary location"];

  return (
    <div>
      <StepIndicator current={step} total={STEPS.length} />

      {step === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Tell us about your organization</CardTitle>
            <CardDescription>
              This determines which compliance checklist we generate for you.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <Label htmlFor="org-name">Organization name</Label>
              <Input
                id="org-name"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Sunrise Micro Academy"
                className="mt-1"
              />
            </div>

            <div>
              <Label>Organization type</Label>
              <div className="mt-2 grid gap-2">
                {ORG_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setOrgType(t.value)}
                    className={cn(
                      "w-full text-left px-4 py-3 rounded-lg border-2 transition-colors",
                      orgType === t.value
                        ? "border-primary bg-primary/5"
                        : "border-gray-200 hover:border-gray-300"
                    )}
                  >
                    <div className="font-medium text-sm text-gray-900">{t.label}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{t.description}</div>
                  </button>
                ))}
              </div>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <Button
              onClick={handleStep0}
              disabled={!orgName.trim() || !orgType || createOrg.isPending}
              className="w-full"
            >
              {createOrg.isPending ? "Creating…" : "Continue"}
            </Button>
          </CardContent>
        </Card>
      )}

      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Which ESA programs do you accept?</CardTitle>
            <CardDescription>
              Select all programs you participate in. We&apos;ll generate a compliance
              checklist for each one.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-2">
              {STATE_PROGRAMS.map((p) => {
                const selected = selectedSlugs.includes(p.slug);
                return (
                  <button
                    key={p.slug}
                    type="button"
                    onClick={() =>
                      setSelectedSlugs((prev) =>
                        selected ? prev.filter((s) => s !== p.slug) : [...prev, p.slug]
                      )
                    }
                    className={cn(
                      "w-full text-left px-4 py-3 rounded-lg border-2 transition-colors",
                      selected
                        ? "border-primary bg-primary/5"
                        : "border-gray-200 hover:border-gray-300"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded text-xs font-bold bg-gray-100 text-gray-600">
                            {p.state}
                          </span>
                          <span className="font-medium text-sm text-gray-900">{p.label}</span>
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5 ml-8">{p.description}</div>
                      </div>
                      {selected && (
                        <svg className="w-5 h-5 text-primary flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(0)} className="flex-1">
                Back
              </Button>
              <Button
                onClick={handleStep1}
                disabled={!selectedSlugs.length || enrollPrograms.isPending}
                className="flex-1"
              >
                {enrollPrograms.isPending ? "Setting up…" : `Continue (${selectedSlugs.length} selected)`}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Your primary location</CardTitle>
            <CardDescription>
              The physical address where you deliver services. Required for most state
              ESA programs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleStep2} className="space-y-4">
              <div>
                <Label htmlFor="loc-name">Location name</Label>
                <Input
                  id="loc-name"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="Main Campus"
                  required
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="addr1">Street address</Label>
                <Input
                  id="addr1"
                  value={address1}
                  onChange={(e) => setAddress1(e.target.value)}
                  placeholder="123 Main St"
                  required
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="addr2">Suite / unit (optional)</Label>
                <Input
                  id="addr2"
                  value={address2}
                  onChange={(e) => setAddress2(e.target.value)}
                  placeholder="Suite 100"
                  className="mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="city">City</Label>
                  <Input
                    id="city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    required
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="zip">ZIP code</Label>
                  <Input
                    id="zip"
                    value={zip}
                    onChange={(e) => setZip(e.target.value)}
                    placeholder="85001"
                    pattern="\d{5}(-\d{4})?"
                    required
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="state">State</Label>
                <select
                  id="state"
                  value={locationState}
                  onChange={(e) => setLocationState(e.target.value)}
                  required
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Select a state</option>
                  {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              {error && <p className="text-sm text-destructive">{error}</p>}

              <div className="flex gap-3 pt-2">
                <Button type="button" variant="outline" onClick={() => setStep(1)} className="flex-1">
                  Back
                </Button>
                <Button
                  type="submit"
                  disabled={createLocation.isPending || completeOnboarding.isPending}
                  className="flex-1"
                >
                  {createLocation.isPending || completeOnboarding.isPending
                    ? "Finishing setup…"
                    : "Go to my dashboard"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
