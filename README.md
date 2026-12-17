# DeutschMeister

A mobile-first German learning platform for English-speaking learners, designed to grow from A1.1 to C2.2.

## Current MVP

- Responsive landing page and Supabase email/password plus Google OAuth sign-in.
- Protected onboarding for exam goals and daily study time.
- An eight-question starter placement check with server-side scoring.
- Learner dashboard with recommended level, daily plan, and skill overview.
- Supabase schema for curriculum, learning progress, placement, and related platform features.

The Unit 1 lesson player and subsequent curriculum modules are not implemented yet. The architecture and original A1.1 Unit 1 content are in [`docs/architecture.md`](docs/architecture.md) and [`content/a1-1/unit-01.md`](content/a1-1/unit-01.md).

## Run locally

1. Use Node.js 20.9 or later.
2. Install dependencies:

   ```sh
   npm install
   ```

3. Create a Supabase project. In **Authentication → URL Configuration**, add `http://localhost:3000/auth/callback` as an allowed redirect URL. Enable email/password sign-in. For Google sign-in, configure the Google OAuth provider and its provider-side callback URL in Supabase.
4. Copy `.env.example` to `.env.local` and set the project URL and publishable/anonymous key:

   ```text
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```

   Do not use a Supabase service-role key in the browser or commit credentials.

5. Apply `supabase/migrations/0001_initial_schema.sql` followed by `supabase/migrations/0002_seed_levels_and_placement.sql` in the Supabase SQL editor or using the Supabase CLI.
6. Start the app:

   ```sh
   npm run dev
   ```

Visit [http://localhost:3000](http://localhost:3000). Without Supabase configuration, public pages remain available and account flows show setup instructions; authentication and saved progress require the configured project and migrations.

## Quality checks

```sh
npm run lint
npx tsc --noEmit
npm run build
```

## Architecture and content

- [`docs/architecture.md`](docs/architecture.md) describes the proposed application boundaries, data model, UI, security, and delivery plan.
- [`content/a1-1/unit-01.md`](content/a1-1/unit-01.md) contains original A1.1 Unit 1 scripts, vocabulary, quiz, workbook, and rights notes.
- [`supabase/migrations/`](supabase/migrations/) holds the initial schema, access policies, starter placement function, and level seed data.

Placement is a short, low-confidence starting suggestion, not an official CEFR assessment or exam result. Learners can retake it. Content and feature scopes not listed under “Current MVP” are design/content baselines, not implemented services.
