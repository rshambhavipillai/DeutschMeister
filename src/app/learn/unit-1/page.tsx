"use client";

import Link from "next/link";
import { useState } from "react";

const steps = [
  { short: "01", label: "Warm-up", time: "5 min" },
  { short: "02", label: "Video", time: "10 min" },
  { short: "03", label: "Vocabulary", time: "8 min" },
  { short: "04", label: "Grammar", time: "7 min" },
  { short: "05", label: "Listening", time: "6 min" },
  { short: "06", label: "Speaking", time: "6 min" },
  { short: "07", label: "Writing", time: "4 min" },
  { short: "08", label: "Quiz", time: "3 min" },
] as const;

const vocabulary = [
  { german: "Hallo", english: "Hello / Hi", example: "Hallo, Mia!" },
  { german: "Guten Morgen", english: "Good morning", example: "Guten Morgen, Alex!" },
  { german: "Ich heiße ...", english: "My name is ...", example: "Ich heiße Noor." },
  { german: "Wie heißt du?", english: "What's your name? (informal)", example: "Wie heißt du? — Ich heiße Sam." },
  { german: "Wie heißen Sie?", english: "What's your name? (polite)", example: "Wie heißen Sie? — Ich heiße Frau Lee." },
  { german: "Auf Wiedersehen", english: "Goodbye (polite)", example: "Auf Wiedersehen, Frau Lee." },
] as const;

export default function UnitOneLessonPage() {
  const [activeStep, setActiveStep] = useState(0);
  const [videoAnswer, setVideoAnswer] = useState<string | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [cardRevealed, setCardRevealed] = useState(false);
  const [tileAnswer, setTileAnswer] = useState<string[]>([]);
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const [writtenName, setWrittenName] = useState("");

  const tileOptions = ["Ich", "heiße", "Noor"];

  function nextStep() {
    setActiveStep((step) => Math.min(step + 1, steps.length - 1));
  }

  function previousStep() {
    setActiveStep((step) => Math.max(step - 1, 0));
  }

  return (
    <main className="lesson-shell">
      <header className="lesson-topbar">
        <Link className="brand lesson-brand" href="/dashboard">
          <span className="brand-mark">D</span> DeutschMeister
        </Link>
        <Link className="lesson-exit" href="/dashboard">Exit lesson <span aria-hidden="true">×</span></Link>
      </header>

      <aside className="lesson-sidebar" aria-label="Lesson steps">
        <div className="lesson-heading">
          <span>A1.1 · UNIT 1</span>
          <h1>Hallo! Ich heiße ...</h1>
          <p>Greetings & first introductions</p>
        </div>
        <nav className="lesson-steps">
          {steps.map((step, index) => (
            <button
              className={`lesson-step ${index === activeStep ? "active" : ""} ${index < activeStep ? "complete" : ""}`}
              type="button"
              key={step.label}
              onClick={() => setActiveStep(index)}
              aria-current={index === activeStep ? "step" : undefined}
            >
              <span className="lesson-step-number">{index < activeStep ? "✓" : step.short}</span>
              <span><strong>{step.label}</strong><small>{step.time}</small></span>
            </button>
          ))}
        </nav>
      </aside>

      <section className="lesson-main">
        <div className="lesson-progress" aria-label={`Step ${activeStep + 1} of ${steps.length}`}>
          <span style={{ width: `${((activeStep + 1) / steps.length) * 100}%` }} />
        </div>

        {activeStep === 0 ? (
          <LessonPanel
            eyebrow="WARM-UP · 5 MINUTES"
            title="Begin with a friendly hello"
            intro="Choose a greeting, say your name, and pass the turn with Und du?"
          >
            <div className="warmup-grid">
              {["Guten Morgen", "Guten Tag", "Guten Abend"].map((greeting) => (
                <button className="warmup-card" type="button" key={greeting}>
                  <span aria-hidden="true">◉</span>
                  <strong>{greeting}</strong>
                  <small>When would you use this?</small>
                </button>
              ))}
            </div>
            <div className="phrase-callout">
              <span>TRY THIS</span>
              <strong>Hallo! Ich heiße … Und du?</strong>
            </div>
          </LessonPanel>
        ) : null}

        {activeStep === 1 ? (
          <LessonPanel
            eyebrow="VIDEO · 10 MINUTES"
            title="Meet Mia, Alex, and Frau Lee"
            intro="Production script demo. The lesson follows the original 10-minute Day 1 script."
          >
            <div className="video-stage">
              <div className="video-caption">Guten Tag. Wie heißen Sie?</div>
              <div className="video-person" aria-hidden="true">
                <span className="video-head" /><span className="video-body" />
              </div>
              <button className="video-play" type="button" aria-label="Play lesson demo">▶</button>
              <span className="video-time">02:30 / 10:00</span>
            </div>
            <div className="video-controls">
              <button type="button">German captions</button>
              <button type="button">English</button>
              <button type="button">Captions off</button>
            </div>
            <fieldset className="answer-box">
              <legend>Checkpoint: Who would you address with Sie?</legend>
              {["A new classmate", "A new professor at reception"].map((answer) => (
                <button
                  type="button"
                  className={videoAnswer === answer ? "selected" : ""}
                  key={answer}
                  onClick={() => setVideoAnswer(answer)}
                >
                  {answer}
                </button>
              ))}
              {videoAnswer ? (
                <p className={videoAnswer === "A new professor at reception" ? "correct" : "incorrect"} role="status">
                  {videoAnswer === "A new professor at reception"
                    ? "Correct. Sie is the polite or formal choice."
                    : "Try again: a formal first meeting calls for Sie."}
                </p>
              ) : null}
            </fieldset>
          </LessonPanel>
        ) : null}

        {activeStep === 2 ? (
          <LessonPanel
            eyebrow="VOCABULARY · 8 MINUTES"
            title={vocabulary[cardIndex].german}
            intro={vocabulary[cardIndex].english}
          >
            <div className="flashcard" onClick={() => setCardRevealed((revealed) => !revealed)} role="button" tabIndex={0}>
              <span className="flashcard-type">GERMAN · CARD {cardIndex + 1} OF {vocabulary.length}</span>
              {cardRevealed ? (
                <div className="flashcard-answer">
                  <strong>{vocabulary[cardIndex].english}</strong>
                  <small>{vocabulary[cardIndex].example}</small>
                </div>
              ) : (
                <span className="flashcard-hint">Tap to reveal meaning</span>
              )}
            </div>
            <div className="card-actions">
              <button type="button" onClick={() => { setCardRevealed(false); setCardIndex((cardIndex - 1 + vocabulary.length) % vocabulary.length); }}>Again</button>
              <button type="button" onClick={() => { setCardRevealed(false); setCardIndex((cardIndex + 1) % vocabulary.length); }}>Got it</button>
            </div>
          </LessonPanel>
        ) : null}

        {activeStep === 3 ? (
          <LessonPanel
            eyebrow="GRAMMAR · 7 MINUTES"
            title="Keep useful name chunks together"
            intro="Learn the pattern before drilling a full conjugation table."
          >
            <div className="grammar-grid">
              <article><span>I · informal</span><strong>Ich heiße + name</strong><p>Ich heiße Noor.</p></article>
              <article><span>YOU · informal</span><strong>Wie heißt du?</strong><p>Wie heißt du?</p></article>
              <article><span>YOU · polite</span><strong>Wie heißen Sie?</strong><p>Wie heißen Sie?</p></article>
            </div>
            <div className="tile-game">
              <p>Build the sentence:</p>
              <div className="tile-answer" aria-live="polite">
                {tileAnswer.length ? tileAnswer.join(" ") : "Choose tiles in order"}
              </div>
              <div className="tile-options">
                {tileOptions.map((tile) => (
                  <button
                    type="button"
                    key={tile}
                    onClick={() => setTileAnswer((answer) => answer.includes(tile) ? answer : [...answer, tile])}
                  >
                    {tile}
                  </button>
                ))}
              </div>
              <button className="text-button" type="button" onClick={() => setTileAnswer([])}>Clear</button>
              {tileAnswer.join(" ") === "Ich heiße Noor" ? <p className="correct" role="status">Correct! Ich first, then heiße, then the name.</p> : null}
            </div>
          </LessonPanel>
        ) : null}

        {activeStep === 4 ? (
          <LessonPanel
            eyebrow="LISTENING · 6 MINUTES"
            title="Im Deutschkurs"
            intro="Listen for names and greetings in a short first-meeting dialogue."
          >
            <div className="audio-player">
              <button type="button" aria-label="Play dialogue">▶</button>
              <div><span>Guten Morgen! Ich heiße Amir.</span><div className="audio-track"><i /></div></div>
              <small>0:00 / 1:04</small>
            </div>
            <details className="transcript">
              <summary>Show original dialogue transcript</summary>
              <p><strong>Lena:</strong> Guten Morgen!</p>
              <p><strong>Amir:</strong> Guten Morgen! Ich heiße Amir.</p>
              <p><strong>Lena:</strong> Hallo, Amir. Ich heiße Lena. Wie heißt du?</p>
              <p><strong>Amir:</strong> Ich heiße Amir.</p>
            </details>
          </LessonPanel>
        ) : null}

        {activeStep === 5 ? (
          <LessonPanel
            eyebrow="SPEAKING · 6 MINUTES"
            title="Practice an informal introduction"
            intro="Record locally only if you choose. Automated pronunciation scoring is not enabled."
          >
            <div className="speaking-card">
              <span>MODEL</span>
              <strong>Hallo! Ich heiße Mia. Wie heißt du?</strong>
              <p>Substitute your name, then ask back: <strong>Und du?</strong></p>
              <div className="record-controls">
                <button type="button">● Start recording</button>
                <button type="button">▶ Play model</button>
              </div>
            </div>
            <div className="speaking-rubric">
              <span>SELF-CHECK</span>
              {["I used a greeting", "I said my name", "I asked a complete question", "I matched du or Sie"].map((item) => (
                <label key={item}><input type="checkbox" /> {item}</label>
              ))}
            </div>
          </LessonPanel>
        ) : null}

        {activeStep === 6 ? (
          <LessonPanel
            eyebrow="WRITING · 4 MINUTES"
            title="Write your name card"
            intro="Use your preferred name. You do not need to share personal information."
          >
            <div className="name-card">
              <span>HALLO!</span>
              <label htmlFor="learner-name">Ich heiße</label>
              <input
                id="learner-name"
                value={writtenName}
                onChange={(event) => setWrittenName(event.target.value)}
                placeholder="your name"
              />
              <p>{writtenName ? `Ich heiße ${writtenName}.` : "Ich heiße …"}</p>
            </div>
          </LessonPanel>
        ) : null}

        {activeStep === 7 ? (
          <LessonPanel
            eyebrow="QUIZ · 3 MINUTES"
            title="Quick check"
            intro="Choose the most natural answer."
          >
            <fieldset className="quiz-box">
              <legend>A new professor asks: Wie heißen Sie? What is the polite reply?</legend>
              {["Ich heiße Frau Lee.", "Wie heißt du?", "Tschüss!"].map((answer) => (
                <button
                  type="button"
                  className={quizAnswer === answer ? "selected" : ""}
                  key={answer}
                  onClick={() => setQuizAnswer(answer)}
                >
                  {answer}
                </button>
              ))}
              {quizAnswer ? (
                <p className={quizAnswer === "Ich heiße Frau Lee." ? "correct" : "incorrect"} role="status">
                  {quizAnswer === "Ich heiße Frau Lee."
                    ? "Correct. Use Ich heiße ... to give your name."
                    : "Not quite. To give your name, use Ich heiße ..."}
                </p>
              ) : null}
            </fieldset>
            {quizAnswer === "Ich heiße Frau Lee." ? (
              <div className="lesson-complete">
                <span>UNIT 1 · DAY 1</span>
                <h2>Gut gemacht!</h2>
                <p>You greeted someone, said a name, and asked a name question.</p>
                <Link className="button button-dark" href="/dashboard">Return to dashboard</Link>
              </div>
            ) : null}
          </LessonPanel>
        ) : null}

        <footer className="lesson-footer">
          <button type="button" onClick={previousStep} disabled={activeStep === 0}>← Previous</button>
          {activeStep < steps.length - 1 ? (
            <button className="lesson-next" type="button" onClick={nextStep}>Continue <span aria-hidden="true">→</span></button>
          ) : (
            <Link className="lesson-next" href="/dashboard">Finish</Link>
          )}
        </footer>
      </section>
    </main>
  );
}

function LessonPanel({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <article className="lesson-panel">
      <header className="lesson-panel-heading">
        <span className="eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        <p>{intro}</p>
      </header>
      {children}
    </article>
  );
}
