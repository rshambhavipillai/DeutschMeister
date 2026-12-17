import Link from "next/link";
import { redirect } from "next/navigation";
import { saveOnboarding } from "@/app/onboarding/actions";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const instant = false;

type OnboardingProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function OnboardingPage({ searchParams }: OnboardingProps) {
  const params = await searchParams;
  if (!isSupabaseConfigured()) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <span className="eyebrow">SETUP REQUIRED</span>
          <h1>Connect your learning account</h1>
          <p className="muted">
            Add your Supabase project URL and anonymous key to <code>.env.local</code>,
            then reload this page.
          </p>
          <Link className="button button-primary" href="/">
            Back to home
          </Link>
        </section>
      </main>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");

  return (
    <main className="auth-page">
      <Link className="brand" href="/">
        <span className="brand-mark">D</span> DeutschMeister
      </Link>
      <section className="auth-card">
        <span className="eyebrow">STEP 1 OF 2 · YOUR GOALS</span>
        <h1>What are you learning German for?</h1>
        <p className="muted">
          We&apos;ll shape a study plan around your life. You can change these
          choices any time.
        </p>
        {params.error ? (
          <p className="notice notice-error" role="alert">
            {params.error}
          </p>
        ) : null}
        <form action={saveOnboarding} className="auth-form">
          <label htmlFor="targetExam">Exam goal</label>
          <select id="targetExam" name="targetExam" defaultValue="goethe" required>
            <option value="goethe">Goethe-Zertifikat</option>
            <option value="telc">telc</option>
            <option value="testdaf">TestDaF</option>
            <option value="dsh">DSH</option>
            <option value="other">Everyday German / not sure yet</option>
          </select>
          <label htmlFor="targetExamDate">Exam date (optional)</label>
          <input id="targetExamDate" name="targetExamDate" type="date" />
          <label htmlFor="dailyMinutes">Time you can study each day</label>
          <select id="dailyMinutes" name="dailyMinutes" defaultValue="60">
            <option value="30">30 minutes · steady progress</option>
            <option value="60">1 hour · focused routine</option>
            <option value="180">3 hours · intensive course</option>
          </select>
          <label className="check-label">
            <input name="reminderEnabled" type="checkbox" />
            Send me a daily study reminder
          </label>
          <button className="button button-primary" type="submit">
            Build my learning plan <span aria-hidden="true">→</span>
          </button>
        </form>
      </section>
    </main>
  );
}
