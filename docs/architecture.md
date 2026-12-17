# DeutschMeister: platform architecture

## 1. Product and delivery boundary

DeutschMeister is a mobile-first, accessible German-learning platform for English-speaking absolute beginners, with optional English, German, and Hindi interface copy. Its curriculum has 12 sub-levels (A1.1 through C2.2), eight units per sub-level, and seven lesson days per unit: five teaching days, one review day, and one unit-test day. A level concludes with a four-skill mock exam.

**Phase 0: Kindergarten Foundations** is a short, optional, age-respectful on-ramp before and alongside A1.1. It introduces the alphabet and letter sounds, pronunciation patterns, numbers, everyday themes, greetings, classroom routines, articles/plurals, and picture-dictionary practice without assuming the learner is a child.

This document defines the proposed production architecture and the first content increment. It is a design baseline, not a claim that services, credentials, licensed media, or the full curriculum have already been provisioned. The MVP implementation should start only after this architecture and Unit 1 content are approved.

### MVP boundary

- Next.js App Router, TypeScript, Tailwind CSS, and Supabase.
- Email/password and OAuth authentication, learner profile, onboarding, goals, and placement.
- Dashboard with current unit, daily plan, streak, XP, and skill progress.
- A1.1 Unit 1: scripted video lesson, vocabulary/cards, listening player and transcript, workbook activity, speaking recorder, and quiz.
- Persisted lesson/quiz/card progress with server-side authorization.
- Responsive PWA shell; offline caching only for explicitly downloadable, licensed learning assets.

Payment processing, AI tutor/feedback, community, admin CMS, full exam banks, 12-level content, and automated speech scoring are later increments. The MVP can use a demo video/audio asset slot and browser speech input where supported, while clearly labeling unavailable capabilities. Do not present placeholder scoring as certified exam or pronunciation assessment.

## 2. System architecture

```text
Browser / installable PWA
  Next.js pages, accessible lesson components, service worker
        |
        | HTTPS, server actions / route handlers
        v
Next.js application
  Auth/session checks | curriculum read APIs | progress writes
  validation | rate limits | provider adapters
        |
        +---- Supabase Auth
        +---- Supabase Postgres (RLS enabled)
        +---- Supabase Storage (private originals; signed delivery)
        +---- Supabase Realtime (optional community updates)
        |
        +---- HLS video CDN/player (licensed/transcoded media)
        +---- LLM provider adapter (opt-in tutor and writing feedback)
        +---- Speech provider adapter (browser capability / opted-in server STT)
        +---- TTS provider adapter (German neural audio)
        +---- Stripe (subscriptions and verified webhooks)
```

### Responsibilities and boundaries

- **Next.js:** rendering, navigation, server-side session enforcement, form validation, and orchestration. Keep provider secrets and service-role keys server-only.
- **Supabase Auth:** identity and sessions. `profiles.id` references `auth.users.id`; never duplicate passwords or store OAuth tokens in application tables.
- **Postgres:** curriculum, learner state, attempts, scheduling state, and community records. Enforce ownership and publication status with RLS, not UI checks.
- **Storage:** private source files and learner recordings by default. Use short-lived signed URLs; avoid public buckets for user work or unpublished content.
- **External providers:** call through narrow server-side adapters. Store provider, consent, model/version, and usage metadata where needed; never send more learner data than the feature requires.
- **Offline/PWA:** cache the app shell and a learner-selected manifest of published downloadable assets. Do not cache auth responses, private media URLs, or other users' data.
- **Interoperability:** user-owned flashcard decks should support validated Anki import/export; preserve card text and media rights metadata, and never export platform answer keys or another learner's content.

### App organization

```text
src/
  app/(public)/                 landing, pricing, sign-in, sign-up
  app/(learner)/                onboarding, dashboard, learning, library, profile
  app/(admin)/                  protected content-management pages
  app/api/                      provider callbacks and webhooks
  components/                   shared accessible UI
  features/
    auth/ dashboard/ placement/ curriculum/ flashcards/
    listening/ workbook/ speaking/ writing/ exams/
  lib/
    supabase/                   browser, server, and middleware clients
    auth/ validation/ security/ providers/
  types/                        generated database types
supabase/
  migrations/
  seed/
```

Use server components for read-heavy curriculum pages and client components for interactive drills, audio controls, timers, and recording. Validate all mutations with shared schemas, authorize ownership at the server boundary, and return explicit user-safe errors. Generate TypeScript database types from migrations.

## 3. Core data model

The schema is normalized around published curriculum and per-user learning state. UUIDs are used for application records; stable `code` fields identify curriculum records across imports. Times are UTC `timestamptz`. `jsonb` is reserved for typed, versioned exercise payloads and provider metadata, not primary relational links.

| Table | Purpose and key relationships |
|---|---|
| `profiles` | Learner preferences and public-safe profile; one row per `auth.users` account. |
| `learner_goals` | Exam date, target exam, daily minutes, and reminder preference. |
| `levels` | 12 ordered CEFR sub-levels and vocabulary targets. |
| `units` | Eight ordered units per level. |
| `lessons` | Seven ordered lesson days per unit; day kind is teaching, review, or test. |
| `media_assets`, `video_lessons` | Published assets with rights metadata; video lesson records hold caption/chapter tracks and player options. |
| `podcast_episodes` | Unit-linked episode audio, transcript, type, and publication state. |
| `workbooks`, `workbook_exercises`, `workbook_answer_keys` | Printable/interactive workbook links; solutions and explanations are isolated from learner reads. |
| `lesson_steps` | Ordered unit-template activities and references to content. |
| `vocabulary_items` | Lemma, article, plural, translations, examples, and audio/image references. |
| `decks`, `cards` | System or user decks and typed prompts/answers linked to vocabulary. |
| `exercises`, `exercise_answer_keys` | Interactive prompts and separate server/editor-only solutions and explanations. |
| `quizzes`, `quiz_questions`, `quiz_question_keys` | Daily, unit, level, placement, or mock-exam assessments; solutions are not learner-readable. |
| `quiz_attempts`, `quiz_answers` | Learner submissions, scoring, and per-answer explanations. |
| `lesson_progress`, `unit_progress` | Completion and aggregate progress, scoped to a learner. |
| `card_reviews` | FSRS scheduling state per learner/card; review events are append-only. |
| `playlists`, `playlist_items` | Curated or user-created ordered media collections. |
| `learner_badges` | Award history and badge criteria reference. |
| `posts` | Moderated community posts; replies reference parent posts. |
| `tandem_profiles`, `tandem_matches` *(later migration)* | Explicit opt-in language-partner preferences and pair/match lifecycle; never expose private contact details by default. |
| `teacher_profiles`, `correction_requests`, `correction_submissions` *(later migration)* | Teacher marketplace profiles, learner-submitted work, and feedback/booking lifecycle. |
| `placement_attempts`, `skill_scores` | Placement answers/results and skill-level estimates with provenance. |
| `subscriptions` | Stripe customer/subscription identifiers and entitlement state; webhook-maintained. |

### Key integrity and access rules

- Unique `(level_id, position)` for units, `(unit_id, position)` for lessons, and `(lesson_id, position)` for lesson steps.
- Unique `(deck_id, position)` for cards and `(quiz_id, position)` for questions.
- Curriculum content is readable only when published; draft writes are limited to authorized content editors.
- A learner may read/update only their own profile, goals, progress, attempts, reviews, playlists, and recordings.
- User-created records have an `owner_id`; system records use a null owner and cannot be changed by learners.
- Quiz answers and flashcard scheduling mutations are accepted through server-authorized endpoints; do not expose answer keys in learner-readable unpublished/test payloads.
- `profiles`, `learner_goals`, progress, attempts, reviews, playlists, and subscriptions have RLS enabled. Community visibility is controlled by an explicit moderation/publishing state.
- The Supabase service-role key bypasses RLS and must never be shipped to a browser.

## 4. UI wireframes (text)

### Onboarding and placement

1. **Welcome:** language selector (English/German/Hindi), accessibility options, sign-up/sign-in.
2. **Goal setup:** target exam/date, available study minutes, reminder consent, Germany goals.
3. **Placement:** explain that it is adaptive and non-binding; provide beginner-start option; show accessible question types and progress.
4. **Placement result:** estimated level and four skill estimates, confidence/limitations, recommended start level, and option to begin at A1.1 or retake.

### Learner dashboard

```text
[Brand] [A1.1 ▾]                         [streak] [profile]
Good morning, {name}                       Today's plan [30m | 1h | 3h]
Continue learning: Unit 1 / Day 1          [Resume]
Level map: A1.1 ━━━○○○○○○○○ ... C2.2
Today's tasks: flashcards | listen | speak | workbook
Skills: Lesen [progress] Hören [progress] Schreiben [progress] Sprechen [progress]
Weak-area focus | vocabulary target | recent badges
```

### Unit lesson

```text
Unit breadcrumb / Day progress / estimated time
1 Warm-up       flashcard due count and start
2 Video         HLS/captions DE|EN|off/checkpoint questions
3 Vocabulary    audio, image, article color, add/review
4 Grammar       concise explanation and interactive drills
5 Listening     speed, transcript, sentence replay, gap-fill
6 Reading       graded text and tap-to-meaning
7 Speaking      listen, record, replay, optional feedback
8 Writing       guided prompt and revision checklist
9 Game          accessible keyboard-playable mini-game
10 Quiz         daily quiz and immediate explanations
11 Reflection   "Ich kann..." checklist and next recommendation
```

### Flashcards and podcast

- **Cards:** one prompt at a time; accessible reveal; recognition/production/cloze/listening/typing mode; audio replay; article color plus text label; Again/Hard/Good/Easy controls; session progress and pause.
- **Podcast:** title and level, play/pause, 0.5x–1.5x, seek, sentence replay, transcript toggle, word meaning, download when permitted, gap-fill toggle, and a visible transcript/audio licensing note.

### Workbook, speaking, and exams

- **Workbook:** printable page view, interactive answer controls, save draft, check answers, clear explanation, answer key gated until attempt where appropriate.
- **Speaking:** prompt, model audio, microphone permission explanation, record/stop/replay/delete, transcript only with consent; disclose browser/provider limitations and offer a non-recording alternative.
- **Exam:** skill tabs for Lesen/Hören/Schreiben/Sprechen, timed and untimed practice, accommodations, completion state, rubric-based feedback, and explicit notice that practice results do not guarantee official exam outcomes.

### Admin content studio

Role-protected pages for level/unit/lesson editing, media upload, metadata and rights/expiry fields, question preview, accessibility checks, draft/publish workflow, and audit history. Publishing requires rights metadata and a completed content QA checklist.

### Community (later increment)

- **Forum:** topic feed, level/language filters, reply composer, reporting and moderation states.
- **Tandem matching:** opt-in profile, target/native language, availability windows, and match request/accept/block controls. Reveal contact details only after mutual consent.
- **Teacher correction marketplace:** task type, level, rubric, price/availability, consent, and submission state; teachers review learning work and do not guarantee exam results.

## 5. Learning and content rules

- Follow the required lesson order: warm-up, video, vocabulary, grammar, listening, reading, speaking, writing, game, quiz, reflection.
- Phase 0 foundations cover ABC/letter names and Anlaute, ä/ö/ü/ß, ch (ich/ach), r, sch, sp/st, ei/ie/eu/äu, vowel length, numbers and simple maths, colors/shapes, animals/body/family/food/clothes/toys/weather, weekdays/months/seasons/time, greetings/politeness, der/die/das with text-plus-color cues, plural patterns, classroom phrases/Morgenkreis, picture dictionary, tracing, and optional Sütterlin. Songs and rhymes must be original, appropriately licensed, or rights-verified public domain.
- At each level, target roughly 80% comprehensible learner-level input and 20% clearly marked stretch.
- Sequence recognition before production; use retrieval, interleaving, error explanations, and scheduled reviews.
- Provide 30-minute, 1-hour, and 3-hour daily plans. The intensive plan includes video (45m), cards (30m), listening (30m), speaking (30m), workbook (30m), and writing (15m).
- Track word knowledge separately from raw card count. Initial milestone targets: A1 800, A2 1,500, B1 2,500, B2 4,500, C1 8,000, C2 12,000+.
- Treat speech and AI writing feedback as formative and fallible; give learners a route to correct or ignore automated feedback.
- Use FSRS scheduling state (due date, stability, difficulty, elapsed/scheduled days, repetitions, lapses, state, last review, algorithm version). Keep review events append-only to support rescheduling and audit.
- Placement is an estimate, not a gate. Re-placement can be triggered by learner request or sustained evidence of under/over-challenge; explain changes and allow override.

## 6. Security, privacy, accessibility, and operations

- Use Supabase Auth sessions, secure cookies, server-side authorization, RLS, input validation, CSRF-safe mutation patterns, and rate limits on sign-in, AI, speech, and quiz endpoints.
- Verify Stripe webhook signatures; make webhook processing idempotent; never grant entitlements based only on client state.
- Record consent before recording or sending voice/writing to an external provider. Provide deletion/export controls and defined retention periods.
- Minimize learner data shared with LLM/STT/TTS vendors; redact identifiers; do not use learner submissions for model training without explicit opt-in.
- Use signed asset URLs, upload size/type limits, malware scanning for uploads, and content security policy.
- Accessibility baseline: semantic landmarks, keyboard operability, visible focus, screen-reader labels, captions/transcripts, reduced-motion support, contrast checks, dyslexia-font option, and no color-only grammar/article distinctions.
- Observability: structured redacted logs, error tracking, audit events for admin publishing and entitlement changes, performance monitoring, and database backups/restore drills.
- CI gates: formatting, lint, type-check, unit tests (scheduling, scoring, authorization), integration tests (RLS and migrations), and a production build. Seed data must be synthetic and contain no secrets.

## 7. Legal and media policy

- Use original commissioned/created content, or material with a documented license that permits the intended streaming, download, adaptation, and commercial use.
- Use public-domain text only after checking jurisdiction, edition, translation, recording, and image rights separately. A public-domain author does not make every translation, recording, or illustration public domain.
- Do not embed copyrighted YouTube/Spotify content unless the rights and platform terms authorize the intended use; embeds do not grant offline-download or redistribution rights.
- Prefer original songs, licensed compositions/recordings, or verified public-domain songs with separately verified arrangements and recordings. Keep source, license, attribution, territory, and expiry on each asset.
- Obtain appropriate consent for learner recordings and community content; provide reporting, moderation, takedown, retention, and account deletion workflows.
- Have qualified counsel review privacy, consumer, accessibility, copyright, and payment obligations for the launch jurisdictions.

## 8. Suggested build sequence (not started)

1. Approve architecture and Unit 1 content; choose auth options, languages at launch, and the exact MVP provider services.
2. Scaffold Next.js, Supabase migrations/RLS, auth, onboarding, placement, and learner dashboard.
3. Build the A1.1 Unit 1 learning experience and seed approved content; validate with teacher review and accessibility tests.
4. Add authoring/publishing workflow, content QA, and analytics.
5. Add subsequent units/levels with subject-matter review and licensed media production.
6. Add billing, community, AI feedback, exams, and offline enhancements behind consent, operational, and legal checks.
