import Link from "next/link";
import { redirect } from "next/navigation";
import { signOutFromDashboard } from "@/app/dashboard/actions";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const instant = false;

type DashboardProps = {
  searchParams: Promise<{ error?: string }>;
};

const skillCards = [
  { name: "Lesen", translation: "Reading", icon: "Aa", color: "mint" },
  { name: "Hören", translation: "Listening", icon: "♫", color: "lavender" },
  { name: "Schreiben", translation: "Writing", icon: "✎", color: "peach" },
  { name: "Sprechen", translation: "Speaking", icon: "◖", color: "yellow" },
] as const;

const planByMinutes: Record<number, { label: string; tasks: string[] }> = {
  30: {
    label: "30-minute steady plan",
    tasks: ["5m · Warm-up cards", "10m · Lesson", "10m · Listening", "5m · Speak & reflect"],
  },
  60: {
    label: "1-hour focused plan",
    tasks: ["5m · Warm-up cards", "15m · Lesson & grammar", "15m · Listening and reading", "15m · Speaking & writing", "10m · Quiz and reflection"],
  },
  180: {
    label: "3-hour intensive plan",
    tasks: ["45m · Video and lesson", "30m · Flashcards", "30m · Listening", "30m · Speaking", "30m · Workbook", "15m · Writing"],
  },
};

export default async function DashboardPage({ searchParams }: DashboardProps) {
  const params = await searchParams;
  if (!isSupabaseConfigured()) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <span className="eyebrow">SETUP REQUIRED</span>
          <h1>Connect your learning account</h1>
          <p className="muted">
            Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to <code>.env.local</code>,
            apply the Supabase migrations, and reload.
          </p>
        </section>
      </main>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");

  const [{ data: goals, error: goalsError }, { data: attempts, error: attemptError }] =
    await Promise.all([
      supabase
        .from("learner_goals")
        .select("target_exam, target_exam_date, daily_minutes")
        .eq("learner_id", user.id)
        .maybeSingle(),
      supabase
        .from("placement_attempts")
        .select("recommended_level_id, result, completed_at")
        .eq("learner_id", user.id)
        .order("completed_at", { ascending: false })
        .limit(1),
    ]);

  if (goalsError) {
    return (
      <SetupMessage
        title="We couldn't load your study goals."
        detail={goalsError.message}
      />
    );
  }
  if (attemptError) {
    return (
      <SetupMessage
        title="We couldn't load your placement result."
        detail={attemptError.message}
      />
    );
  }
  if (!goals) redirect("/onboarding");
  if (!attempts?.length) redirect("/placement");

  const placement = attempts[0];
  const { data: level, error: levelError } = await supabase
    .from("levels")
    .select("code, vocabulary_target")
    .eq("id", placement.recommended_level_id)
    .single();

  if (levelError || !level) {
    return (
      <SetupMessage
        title="Your recommended level isn't available yet."
        detail={levelError?.message ?? "No published level matched your placement."}
      />
    );
  }

  const metadataName = user.user_metadata?.display_name;
  const firstName =
    (typeof metadataName === "string" ? metadataName.split(/\s+/)[0] : null) ??
    user.email?.split("@")[0] ??
    "learner";
  const dailyPlan = planByMinutes[goals.daily_minutes] ?? planByMinutes[60];
  const correctCount =
    typeof placement.result === "object" &&
    placement.result !== null &&
    "correctCount" in placement.result &&
    typeof placement.result.correctCount === "number"
      ? placement.result.correctCount
      : null;
  const examLabel =
    goals.target_exam === "other"
      ? "Everyday German"
      : `${goals.target_exam.toUpperCase()} exam goal`;

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <Link className="brand sidebar-brand" href="/dashboard">
          <span className="brand-mark">D</span> DeutschMeister
        </Link>
        <span className="sidebar-label">YOUR LEARNING SPACE</span>
        <nav className="side-nav" aria-label="Main navigation">
          <Link className="side-link active" href="/dashboard" aria-current="page">
            <span aria-hidden="true">⌂</span> Overview
          </Link>
          <a className="side-link" href="#learning-path">
            <span aria-hidden="true">▤</span> Learning path
          </a>
          <a className="side-link" href="#daily-plan">
            <span aria-hidden="true">◷</span> Daily plan
          </a>
          <a className="side-link" href="#skills">
            <span aria-hidden="true">✳</span> My skills
          </a>
        </nav>
        <div className="sidebar-bottom">
          <div className="teacher-note">
            <span className="teacher-spark" aria-hidden="true">✦</span>
            <p className="teacher-title">A little, often.</p>
            <p>Small daily steps add up to big progress.</p>
          </div>
          <form action={signOutFromDashboard}>
            <button className="side-link sign-out-button" type="submit">
              <span aria-hidden="true">↗</span> Sign out
            </button>
          </form>
        </div>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="breadcrumb">My learning <span aria-hidden="true">/</span> Overview</div>
          <div className="topbar-actions">
            <Link className="goal-chip" href="/onboarding">
              <span className="goal-dot" /> {examLabel}
            </Link>
            <div className="avatar" aria-label={`Signed in as ${firstName}`}>
              {firstName.slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="dashboard-content">
          {params.error ? (
            <p className="notice notice-error" role="alert">{params.error}</p>
          ) : null}
          <section className="welcome-row">
            <div>
              <p className="eyebrow">YOUR NEXT CHAPTER</p>
              <h1>Hallo, {firstName} <span aria-hidden="true">✳</span></h1>
              <p className="welcome-subtitle">
                Every new word brings Germany a little closer.
              </p>
            </div>
            <div className="streak-card">
              <span className="streak-icon" aria-hidden="true">✦</span>
              <div><strong>Start a streak</strong><span>Your first study day awaits</span></div>
            </div>
          </section>

          <section className="hero-card" id="learning-path">
            <div className="hero-copy">
              <span className="hero-kicker">YOUR STARTING POINT</span>
              <h2>{level.code} <span>·</span> Hallo! Ich heiße ...</h2>
              <p>
                Your quick check recommends {level.code}. We&apos;ll start with
                greetings, names, and your first German conversation.
              </p>
              <div className="hero-actions">
                <Link className="button button-light" href="/learn/unit-1">
                  Start Unit 1 lesson
                </Link>
                <Link className="hero-text-link" href="/placement">
                  Retake quick check <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </div>
            <div className="hero-art" aria-hidden="true">
              <span className="art-sun" />
              <span className="art-cloud cloud-one" />
              <span className="art-cloud cloud-two" />
              <span className="art-book">Guten<br />Tag!</span>
              <span className="art-spark spark-one">✳</span>
              <span className="art-spark spark-two">✦</span>
            </div>
            <div className="hero-progress">
              <span>YOUR PATH</span><strong>01 <i>/ 12</i></strong>
              <div className="progress-track"><span style={{ width: "8.3%" }} /></div>
            </div>
          </section>

          <section className="stats-grid" aria-label="Learning overview">
            <article className="stat-card">
              <div className="stat-icon mint" aria-hidden="true">▣</div>
              <div><span className="stat-label">CURRENT LEVEL</span><strong>{level.code}</strong><span className="stat-foot">Your learning starts here</span></div>
            </article>
            <article className="stat-card">
              <div className="stat-icon peach" aria-hidden="true">✦</div>
              <div><span className="stat-label">VOCABULARY GOAL</span><strong>0 <small>/ {level.vocabulary_target}</small></strong><span className="stat-foot">Words learned so far</span></div>
            </article>
            <article className="stat-card">
              <div className="stat-icon yellow" aria-hidden="true">⚡</div>
              <div><span className="stat-label">PLACEMENT CHECK</span><strong>{correctCount === null ? "Ready" : `${correctCount} / 8`}</strong><span className="stat-foot">Informal starting estimate</span></div>
            </article>
          </section>

          <div className="dashboard-columns">
            <section className="panel plan-panel" id="daily-plan">
              <div className="panel-heading">
                <div><span className="eyebrow">MADE FOR YOUR ROUTINE</span><h2>Today&apos;s learning plan</h2></div>
                <span className="duration-pill">{dailyPlan.label}</span>
              </div>
              <div className="plan-list">
                {dailyPlan.tasks.map((task, index) => (
                  <div className="plan-row" key={task}>
                    <span className={`plan-number plan-number-${index + 1}`}>0{index + 1}</span>
                    <span>{task.split(" · ")[1]}</span>
                    <span className="plan-minutes">{task.split(" · ")[0]}</span>
                  </div>
                ))}
              </div>
              <div className="plan-footer">
                <span>Personalized for {goals.daily_minutes} minutes a day</span>
                <Link href="/onboarding">Edit plan <span aria-hidden="true">→</span></Link>
              </div>
            </section>

            <section className="panel skills-panel" id="skills">
              <div className="panel-heading">
                <div><span className="eyebrow">YOUR FOUR SKILLS</span><h2>Room to grow</h2></div>
                <span className="skills-spark" aria-hidden="true">✳</span>
              </div>
              <div className="skill-list">
                {skillCards.map((skill) => (
                  <div className="skill-row" key={skill.name}>
                    <span className={`skill-icon ${skill.color}`} aria-hidden="true">{skill.icon}</span>
                    <span className="skill-name"><strong>{skill.name}</strong><small>{skill.translation}</small></span>
                    <div className="skill-track"><span className={skill.color} style={{ width: "0%" }} /></div>
                    <span className="skill-value">—</span>
                  </div>
                ))}
              </div>
              <p className="skill-note">Skill insights will grow as you complete lessons.</p>
            </section>
          </div>

          <footer className="dashboard-footer">
            <span>Made for learners, one word at a time.</span>
            <span>Placement check: {placement.completed_at ? new Date(placement.completed_at).toLocaleDateString() : "not recorded"}</span>
          </footer>
        </div>
      </section>
    </main>
  );
}

function SetupMessage({ title, detail }: { title: string; detail: string }) {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <span className="eyebrow">DASHBOARD</span>
        <h1>{title}</h1>
        <p className="muted">{detail}</p>
        <Link className="button button-primary" href="/onboarding">Review my goals</Link>
      </section>
    </main>
  );
}
