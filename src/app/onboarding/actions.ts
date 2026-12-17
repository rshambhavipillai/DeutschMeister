"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const exams = new Set(["goethe", "telc", "testdaf", "dsh", "other"]);
const studyMinutes = new Set([30, 60, 180]);

export async function saveOnboarding(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth");

  const targetExam = String(formData.get("targetExam") ?? "");
  const examDateValue = String(formData.get("targetExamDate") ?? "").trim();
  const dailyMinutes = Number(formData.get("dailyMinutes"));
  const reminderEnabled = formData.get("reminderEnabled") === "on";

  if (!exams.has(targetExam) || !studyMinutes.has(dailyMinutes)) {
    redirect("/onboarding?error=Choose%20a%20valid%20goal%20and%20study%20plan");
  }

  const examDate = examDateValue || null;
  if (examDate && !/^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
    redirect("/onboarding?error=Enter%20a%20valid%20exam%20date");
  }

  const { error } = await supabase.from("learner_goals").upsert(
    {
      learner_id: user.id,
      target_exam: targetExam,
      target_exam_date: examDate,
      daily_minutes: dailyMinutes,
      reminder_enabled: reminderEnabled,
    },
    { onConflict: "learner_id" },
  );

  if (error) {
    redirect(`/onboarding?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/placement");
}
