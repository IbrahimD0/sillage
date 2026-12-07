import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/supabase/server";
import { SillageApp } from "./sillage-app";

export default async function HomePage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data || !data.claims.sub) {
    redirect("/login");
  }

  const userEmail =
    typeof data.claims.email === "string" ? data.claims.email : null;

  return <SillageApp userEmail={userEmail} />;
}
