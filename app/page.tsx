import { redirect } from "next/navigation";

// Root path is handled by middleware; this is a fallback.
export default function RootPage() {
  redirect("/dashboard");
}
