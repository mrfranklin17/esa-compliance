import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppSidebar } from "@/components/shared/AppSidebar";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, avatar_url")
    .eq("id", user.id)
    .single();

  const { data: membership } = await supabase
    .from("organization_users")
    .select("role, organizations(id, name, type)")
    .eq("user_id", user.id)
    .not("accepted_at", "is", null)
    .single();

  const org = membership?.organizations && !Array.isArray(membership.organizations)
    ? membership.organizations
    : null;

  return (
    <div className="flex h-screen bg-gray-50">
      <AppSidebar
        org={org}
        role={membership?.role ?? "staff"}
        userEmail={user.email ?? ""}
        userName={profile?.full_name ?? null}
      />
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}
