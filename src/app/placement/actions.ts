"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function submitPlacement(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");

  const answers = Object.fromEntries(
    Array.from({ length: 8 }, (_, index) => {
      const field = `q${index + 1}`;
      const value = formData.get(field);
      return [field, typeof value === "string" ? value : ""];
    }),
  );
  if (Object.values(answers).some((answer) => !["a", "b", "c"].includes(answer))) {
    redirect("/placement?error=Please%20answer%20each%20question");
  }

  const { error } = await supabase.rpc("submit_starter_placement", {
    p_answers: answers,
  });

  if (error) {
    redirect(`/placement?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/dashboard");
}
