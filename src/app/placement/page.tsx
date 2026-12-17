import Link from "next/link";
import { submitPlacement } from "@/app/placement/actions";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const instant = false;

type PlacementProps = {
  searchParams: Promise<{ error?: string }>;
};

const questions = [
  {
    id: "q1",
    skill: "READING",
    prompt: "Read: “Guten Morgen! Ich heiße Anna.” What is the person's name?",
    options: ["Anna", "Morgen", "Guten"],
  },
  {
    id: "q2",
    skill: "READING",
    prompt: "Read: “Auf Wiedersehen!” What does the phrase mean?",
    options: ["Good morning", "Please", "Goodbye"],
  },
  {
    id: "q3",
    skill: "READING",
    prompt: "Choose the polite way to ask a new teacher for their name.",
    options: ["Wie heißt du?", "Wie heißen Sie?", "Ich heiße Sie?"],
  },
  {
    id: "q4",
    skill: "LANGUAGE",
    prompt: "Complete: “Ich ___ aus Kanada.”",
    options: ["komme", "kommt", "kommen"],
  },
  {
    id: "q5",
    skill: "READING",
    prompt: "Read: “Wie geht es dir?” What is the person asking?",
    options: ["Where do you live?", "What is your name?", "How are you?"],
  },
  {
    id: "q6",
    skill: "SPEAKING",
    prompt: "Which reply introduces yourself?",
    options: ["Guten Abend!", "Ich heiße David.", "Auf Wiedersehen!"],
  },
  {
    id: "q7",
    skill: "LANGUAGE",
    prompt: "Choose the correct sentence.",
    options: ["Wir lernen Deutsch.", "Wir lernt Deutsch.", "Wir Deutsch lernen."],
  },
  {
    id: "q8",
    skill: "SPEAKING",
    prompt: "A new colleague says “Guten Tag.” Which reply fits?",
    options: ["Bitte langsam.", "Und du?", "Guten Tag!"],
  },
];

export default async function PlacementPage({ searchParams }: PlacementProps) {
  const params = await searchParams;
  if (!isSupabaseConfigured()) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <span className="eyebrow">SETUP REQUIRED</span>
          <h1>Connect your learning account</h1>
          <p className="muted">
            Add your Supabase project URL and anonymous key to <code>.env.local</code>,
            apply the migrations, then try the placement check again.
          </p>
          <Link className="button button-primary" href="/">Back to home</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-page placement-page">
      <Link className="brand" href="/">
        <span className="brand-mark">D</span> DeutschMeister
      </Link>
      <section className="placement-card">
        <span className="eyebrow">STEP 2 OF 2 · ABOUT 4 MINUTES</span>
        <h1>Let&apos;s find your starting point.</h1>
        <p className="muted">
          This short check helps us choose a first lesson. It&apos;s not an
          official exam or a definitive CEFR assessment. Starting at A1.1 is
          always an option.
        </p>
        {params.error ? (
          <p className="notice notice-error" role="alert">
            {params.error}
          </p>
        ) : null}
        <form action={submitPlacement} className="placement-form">
          {questions.map((question, index) => (
            <fieldset className="placement-question" key={question.id}>
              <legend>
                <span className="question-count">0{index + 1}</span>
                <span className="eyebrow">{question.skill}</span>
                <span className="question-prompt">{question.prompt}</span>
              </legend>
              <div className="placement-options">
                {question.options.map((option, optionIndex) => {
                  const value = String.fromCharCode(97 + optionIndex);
                  return (
                    <label className="option-row" key={value}>
                      <input
                        type="radio"
                        name={question.id}
                        value={value}
                        required
                      />
                      <span>{option}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <button className="button button-primary" type="submit">
            See my recommended start <span aria-hidden="true">→</span>
          </button>
        </form>
      </section>
    </main>
  );
}
