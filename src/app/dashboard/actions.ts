"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signOutFromDashboard() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    redirect(`/dashboard?error=${encodeURIComponent(error.message)}`);
  }
  redirect("/");
}
