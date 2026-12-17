"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function getCredentials(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false as const, error: "Enter a valid email address." };
  }

  if (password.length < 8) {
    return { ok: false as const, error: "Your password must be at least 8 characters." };
  }

  return { ok: true as const, email, password };
}

export async function signIn(formData: FormData) {
  const credentials = getCredentials(formData);
  if (!credentials.ok) {
    redirect(`/auth?error=${encodeURIComponent(credentials.error)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: credentials.email,
    password: credentials.password,
  });

  if (error) {
    redirect(`/auth?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/dashboard");
}

export async function signUp(formData: FormData) {
  const credentials = getCredentials(formData);
  if (!credentials.ok) {
    redirect(`/auth?error=${encodeURIComponent(credentials.error)}`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: credentials.email,
    password: credentials.password,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/auth/callback`,
    },
  });

  if (error) {
    redirect(`/auth?error=${encodeURIComponent(error.message)}`);
  }

  if (!data.session) {
    redirect("/auth?message=Check your email to confirm your account.");
  }

  redirect("/onboarding");
}

export async function signInWithGoogle() {
  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${siteUrl}/auth/callback` },
  });

  if (error) {
    redirect(`/auth?error=${encodeURIComponent(error.message)}`);
  }
  if (!data.url) {
    redirect("/auth?error=Google%20sign-in%20is%20not%20configured");
  }

  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    redirect(`/dashboard?error=${encodeURIComponent(error.message)}`);
  }
  redirect("/");
}
