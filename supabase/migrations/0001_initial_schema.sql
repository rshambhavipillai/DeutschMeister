-- DeutschMeister initial schema for Supabase Postgres.
-- Apply with Supabase migrations; do not expose the service-role key to clients.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  ui_locale text not null default 'en' check (ui_locale in ('en', 'de', 'hi')),
  study_timezone text not null default 'UTC',
  accessibility_preferences jsonb not null default '{}'::jsonb,
  role text not null default 'learner' check (role in ('learner', 'editor', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.learner_goals (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null unique references public.profiles (id) on delete cascade,
  target_exam text check (target_exam in ('goethe', 'telc', 'testdaf', 'dsh', 'other')),
  target_exam_date date,
  daily_minutes integer not null default 60 check (daily_minutes in (30, 60, 180)),
  reminder_enabled boolean not null default false,
  reminder_local_time time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.levels (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code in (
    'A1.1', 'A1.2', 'A2.1', 'A2.2', 'B1.1', 'B1.2',
    'B2.1', 'B2.2', 'C1.1', 'C1.2', 'C2.1', 'C2.2'
  )),
  position smallint not null unique check (position between 1 and 12),
  vocabulary_target integer not null check (vocabulary_target > 0),
  title jsonb not null default '{}'::jsonb,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  level_id uuid not null references public.levels (id) on delete restrict,
  position smallint not null check (position between 1 and 8),
  code text not null unique,
  title jsonb not null default '{}'::jsonb,
  theme text not null,
  learning_objectives jsonb not null default '[]'::jsonb,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (level_id, position)
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('video', 'audio', 'image', 'pdf', 'subtitle', 'other')),
  storage_path text not null unique,
  mime_type text not null,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  language_tag text,
  license_name text not null,
  license_url text,
  attribution text,
  rights_verified_at timestamptz,
  rights_expires_at timestamptz,
  downloadable boolean not null default false,
  is_published boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not is_published or rights_verified_at is not null)
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units (id) on delete restrict,
  position smallint not null check (position between 1 and 7),
  day_kind text not null check (day_kind in ('teaching', 'review', 'test')),
  title jsonb not null default '{}'::jsonb,
  estimated_minutes integer not null default 60 check (estimated_minutes > 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (unit_id, position),
  unique (id, unit_id)
);

create table public.lesson_steps (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  position smallint not null check (position between 1 and 20),
  step_kind text not null check (step_kind in (
    'warmup', 'video', 'vocabulary', 'grammar', 'listening',
    'reading', 'speaking', 'writing', 'game', 'quiz', 'reflection'
  )),
  title jsonb not null default '{}'::jsonb,
  instructions jsonb not null default '{}'::jsonb,
  media_asset_id uuid references public.media_assets (id) on delete set null,
  content_ref_type text,
  content_ref_id uuid,
  estimated_minutes integer not null default 5 check (estimated_minutes > 0),
  unique (lesson_id, position)
);

create table public.video_lessons (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null unique references public.lessons (id) on delete cascade,
  video_asset_id uuid not null references public.media_assets (id) on delete restrict,
  captions jsonb not null default '{}'::jsonb,
  chapters jsonb not null default '[]'::jsonb,
  player_options jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.podcast_episodes (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units (id) on delete cascade,
  lesson_id uuid references public.lessons (id) on delete set null,
  audio_asset_id uuid not null references public.media_assets (id) on delete restrict,
  title jsonb not null,
  episode_kind text not null check (episode_kind in ('story', 'dialogue', 'culture', 'news')),
  transcript jsonb not null,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workbooks (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units (id) on delete cascade,
  lesson_id uuid references public.lessons (id) on delete set null,
  title jsonb not null,
  printable_asset_id uuid references public.media_assets (id) on delete set null,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Answer keys are server/editor-only; learner-visible workbook content and
-- exercise prompts must not contain solutions.
create table public.workbook_answer_keys (
  workbook_id uuid primary key references public.workbooks (id) on delete cascade,
  answer_key jsonb not null,
  explanations jsonb not null default '{}'::jsonb
);

create table public.vocabulary_items (
  id uuid primary key default gen_random_uuid(),
  level_id uuid not null references public.levels (id) on delete restrict,
  unit_id uuid references public.units (id) on delete set null,
  lemma text not null,
  article text check (article in ('der', 'die', 'das')),
  plural_form text,
  translations jsonb not null default '{}'::jsonb,
  example_sentence text,
  mnemonic text,
  audio_asset_id uuid references public.media_assets (id) on delete set null,
  image_asset_id uuid references public.media_assets (id) on delete set null,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index vocabulary_items_level_unit_idx
  on public.vocabulary_items (level_id, unit_id);

create table public.decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete cascade,
  unit_id uuid references public.units (id) on delete set null,
  title text not null,
  description text not null default '',
  source_kind text not null default 'unit'
    check (source_kind in ('unit', 'theme', 'exam', 'user', 'system')),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (owner_id is not null or source_kind <> 'user')
);

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.decks (id) on delete cascade,
  vocabulary_item_id uuid references public.vocabulary_items (id) on delete set null,
  position integer not null check (position > 0),
  card_type text not null check (card_type in (
    'recognition', 'production', 'cloze', 'listening', 'typing'
  )),
  prompt jsonb not null,
  answer jsonb not null,
  created_at timestamptz not null default now(),
  unique (deck_id, position)
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid references public.lessons (id) on delete cascade,
  unit_id uuid references public.units (id) on delete cascade,
  exercise_kind text not null check (exercise_kind in (
    'multiple_choice', 'matching', 'word_order', 'dictation',
    'picture_word', 'speaking', 'writing', 'gap_fill', 'other'
  )),
  payload jsonb not null,
  feedback jsonb not null default '{}'::jsonb,
  version integer not null default 1 check (version > 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  check (lesson_id is not null or unit_id is not null)
);

create table public.exercise_answer_keys (
  exercise_id uuid primary key references public.exercises (id) on delete cascade,
  answer_key jsonb not null,
  explanations jsonb not null default '{}'::jsonb
);
comment on column public.exercises.feedback is
  'Learner-safe hints only; store solutions and answer explanations in exercise_answer_keys.';

create table public.workbook_exercises (
  workbook_id uuid not null references public.workbooks (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  position smallint not null check (position > 0),
  primary key (workbook_id, exercise_id),
  unique (workbook_id, position)
);

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid references public.units (id) on delete cascade,
  level_id uuid references public.levels (id) on delete cascade,
  quiz_kind text not null check (quiz_kind in (
    'daily', 'unit', 'level', 'placement', 'mock_exam', 'mistake_review'
  )),
  exam_format text check (exam_format in ('goethe', 'telc', 'testdaf', 'dsh', 'custom')),
  title jsonb not null default '{}'::jsonb,
  time_limit_seconds integer check (time_limit_seconds is null or time_limit_seconds > 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  check (unit_id is not null or level_id is not null or quiz_kind = 'placement')
);

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  position integer not null check (position > 0),
  skill text check (skill in ('lesen', 'hoeren', 'schreiben', 'sprechen', 'vocabulary', 'grammar')),
  question_kind text not null check (question_kind in (
    'multiple_choice', 'short_answer', 'word_order', 'listening',
    'writing', 'speaking', 'matching', 'gap_fill'
  )),
  prompt jsonb not null,
  options jsonb,
  media_asset_id uuid references public.media_assets (id) on delete set null,
  points numeric(6,2) not null default 1 check (points > 0),
  unique (quiz_id, position)
);

-- Kept separate so ordinary learner reads cannot retrieve quiz solutions.
create table public.quiz_question_keys (
  question_id uuid primary key references public.quiz_questions (id) on delete cascade,
  answer_key jsonb not null,
  explanation jsonb not null default '{}'::jsonb,
  rubric jsonb not null default '{}'::jsonb
);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles (id) on delete cascade,
  quiz_id uuid not null references public.quizzes (id) on delete restrict,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  score numeric(7,2),
  max_score numeric(7,2),
  result jsonb not null default '{}'::jsonb,
  check (score is null or score >= 0),
  check (max_score is null or max_score > 0)
);

create index quiz_attempts_learner_quiz_idx
  on public.quiz_attempts (learner_id, quiz_id, started_at desc);

create table public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.quiz_attempts (id) on delete cascade,
  question_id uuid not null references public.quiz_questions (id) on delete restrict,
  response jsonb not null,
  earned_points numeric(6,2) check (earned_points is null or earned_points >= 0),
  feedback jsonb not null default '{}'::jsonb,
  answered_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);

create table public.lesson_progress (
  learner_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'completed')),
  step_state jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (learner_id, lesson_id)
);

create table public.unit_progress (
  learner_id uuid not null references public.profiles (id) on delete cascade,
  unit_id uuid not null references public.units (id) on delete cascade,
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'completed')),
  xp_earned integer not null default 0 check (xp_earned >= 0),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (learner_id, unit_id)
);

create table public.card_reviews (
  learner_id uuid not null references public.profiles (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  due_at timestamptz not null default now(),
  stability double precision not null default 0 check (stability >= 0),
  difficulty double precision not null default 0 check (difficulty >= 0),
  elapsed_days double precision not null default 0 check (elapsed_days >= 0),
  scheduled_days double precision not null default 0 check (scheduled_days >= 0),
  repetitions integer not null default 0 check (repetitions >= 0),
  lapses integer not null default 0 check (lapses >= 0),
  state text not null default 'new' check (state in ('new', 'learning', 'review', 'relearning')),
  last_review_at timestamptz,
  algorithm_version text not null default 'fsrs',
  updated_at timestamptz not null default now(),
  primary key (learner_id, card_id)
);

create index card_reviews_due_idx on public.card_reviews (learner_id, due_at);

create table public.card_review_events (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  rating smallint not null check (rating between 1 and 4),
  reviewed_at timestamptz not null default now(),
  scheduler_version text not null,
  response_time_ms integer check (response_time_ms is null or response_time_ms >= 0)
);

create index card_review_events_learner_time_idx
  on public.card_review_events (learner_id, reviewed_at desc);

create table public.playlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete cascade,
  title text not null,
  description text not null default '',
  autoplay boolean not null default false,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.playlist_items (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.playlists (id) on delete cascade,
  media_asset_id uuid not null references public.media_assets (id) on delete restrict,
  position integer not null check (position > 0),
  unique (playlist_id, position),
  unique (playlist_id, media_asset_id)
);

create table public.badges (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title jsonb not null,
  description jsonb not null default '{}'::jsonb,
  criteria jsonb not null,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.learner_badges (
  learner_id uuid not null references public.profiles (id) on delete cascade,
  badge_id uuid not null references public.badges (id) on delete restrict,
  awarded_at timestamptz not null default now(),
  evidence jsonb not null default '{}'::jsonb,
  primary key (learner_id, badge_id)
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  parent_post_id uuid references public.posts (id) on delete cascade,
  body text not null check (length(body) between 1 and 10000),
  status text not null default 'pending' check (status in ('pending', 'published', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index posts_parent_created_idx on public.posts (parent_post_id, created_at);

create table public.placement_attempts (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  recommended_level_id uuid references public.levels (id) on delete set null,
  confidence numeric(4,3) check (confidence is null or confidence between 0 and 1),
  result jsonb not null default '{}'::jsonb
);

create table public.skill_scores (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.profiles (id) on delete cascade,
  placement_attempt_id uuid references public.placement_attempts (id) on delete cascade,
  skill text not null check (skill in ('lesen', 'hoeren', 'schreiben', 'sprechen')),
  estimated_level_id uuid references public.levels (id) on delete set null,
  score numeric(7,2),
  confidence numeric(4,3) check (confidence is null or confidence between 0 and 1),
  evidence jsonb not null default '{}'::jsonb,
  assessed_at timestamptz not null default now()
);

create table public.subscriptions (
  learner_id uuid primary key references public.profiles (id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  status text not null default 'inactive'
    check (status in ('inactive', 'trialing', 'active', 'past_due', 'canceled', 'incomplete')),
  price_id text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

-- Create a least-privilege profile on signup. Role can only be assigned by a
-- trusted server/admin workflow, never by a learner-facing update.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.is_content_editor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('editor', 'admin')
  );
$$;

create or replace function public.is_published_lesson(target_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.lessons l
    join public.units u on u.id = l.unit_id
    join public.levels v on v.id = u.level_id
    where l.id = target_lesson_id
      and l.is_published and u.is_published and v.is_published
  );
$$;

create or replace function public.is_published_unit(target_unit_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.units u
    join public.levels v on v.id = u.level_id
    where u.id = target_unit_id and u.is_published and v.is_published
  );
$$;

create or replace function public.is_published_level(target_level_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.levels v
    where v.id = target_level_id and v.is_published
  );
$$;

alter table public.profiles enable row level security;
alter table public.learner_goals enable row level security;
alter table public.levels enable row level security;
alter table public.units enable row level security;
alter table public.media_assets enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_steps enable row level security;
alter table public.video_lessons enable row level security;
alter table public.podcast_episodes enable row level security;
alter table public.workbooks enable row level security;
alter table public.workbook_exercises enable row level security;
alter table public.workbook_answer_keys enable row level security;
alter table public.vocabulary_items enable row level security;
alter table public.decks enable row level security;
alter table public.cards enable row level security;
alter table public.exercises enable row level security;
alter table public.exercise_answer_keys enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_question_keys enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.unit_progress enable row level security;
alter table public.card_reviews enable row level security;
alter table public.card_review_events enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_items enable row level security;
alter table public.badges enable row level security;
alter table public.learner_badges enable row level security;
alter table public.posts enable row level security;
alter table public.placement_attempts enable row level security;
alter table public.skill_scores enable row level security;
alter table public.subscriptions enable row level security;

-- Profiles: learners can see their profile and update only preference columns.
create policy "profile_select_own_or_editor" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_content_editor()));
create policy "profile_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, ui_locale, study_timezone, accessibility_preferences)
  on public.profiles to authenticated;

create policy "goals_select_own" on public.learner_goals
  for select to authenticated using (learner_id = (select auth.uid()));
create policy "goals_insert_own" on public.learner_goals
  for insert to authenticated with check (learner_id = (select auth.uid()));
create policy "goals_update_own" on public.learner_goals
  for update to authenticated using (learner_id = (select auth.uid()))
  with check (learner_id = (select auth.uid()));
grant select, insert, update on public.learner_goals to authenticated;

create policy "levels_read_published" on public.levels
  for select to anon, authenticated
  using (is_published or (select public.is_content_editor()));
create policy "levels_editor_write" on public.levels
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "units_read_published" on public.units
  for select to anon, authenticated
  using (public.is_published_unit(id) or (select public.is_content_editor()));
create policy "units_editor_write" on public.units
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "lessons_read_published" on public.lessons
  for select to anon, authenticated
  using (public.is_published_lesson(id) or (select public.is_content_editor()));
create policy "lessons_editor_write" on public.lessons
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "lesson_steps_read_published" on public.lesson_steps
  for select to anon, authenticated
  using (public.is_published_lesson(lesson_id) or (select public.is_content_editor()));
create policy "lesson_steps_editor_write" on public.lesson_steps
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "video_lessons_read_published" on public.video_lessons
  for select to anon, authenticated
  using (public.is_published_lesson(lesson_id) or (select public.is_content_editor()));
create policy "video_lessons_editor_write" on public.video_lessons
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "podcasts_read_published" on public.podcast_episodes
  for select to anon, authenticated
  using (
    is_published and public.is_published_unit(unit_id)
    or (select public.is_content_editor())
  );
create policy "podcasts_editor_write" on public.podcast_episodes
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "workbooks_read_published" on public.workbooks
  for select to anon, authenticated
  using (
    is_published and public.is_published_unit(unit_id)
    or (select public.is_content_editor())
  );
create policy "workbooks_editor_write" on public.workbooks
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));
create policy "workbook_exercises_read_published" on public.workbook_exercises
  for select to anon, authenticated
  using (exists (
    select 1 from public.workbooks w
    where w.id = workbook_id and w.is_published
      and public.is_published_unit(w.unit_id)
  ) or (select public.is_content_editor()));
create policy "workbook_exercises_editor_write" on public.workbook_exercises
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));
create policy "workbook_keys_editor_only" on public.workbook_answer_keys
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "media_read_published" on public.media_assets
  for select to anon, authenticated
  using (
    (is_published and rights_verified_at is not null
      and (rights_expires_at is null or rights_expires_at > now()))
    or (select public.is_content_editor())
    or owner_id = (select auth.uid())
  );
create policy "media_editor_write" on public.media_assets
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "vocabulary_read_published" on public.vocabulary_items
  for select to anon, authenticated
  using (is_published or (select public.is_content_editor()));
create policy "vocabulary_editor_write" on public.vocabulary_items
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "decks_read_published_or_owned" on public.decks
  for select to authenticated
  using ((is_published and owner_id is null)
    or owner_id = (select auth.uid())
    or (select public.is_content_editor()));
create policy "decks_insert_owned" on public.decks
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and source_kind = 'user');
create policy "decks_update_owned" on public.decks
  for update to authenticated
  using (owner_id = (select auth.uid()) and source_kind = 'user')
  with check (owner_id = (select auth.uid()) and source_kind = 'user');
create policy "decks_editor_write" on public.decks
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "cards_read_visible_deck" on public.cards
  for select to authenticated
  using (exists (
    select 1 from public.decks d
    where d.id = deck_id
      and ((d.is_published and d.owner_id is null)
        or d.owner_id = (select auth.uid())
        or (select public.is_content_editor()))
  ));
create policy "cards_write_owned_deck" on public.cards
  for all to authenticated
  using (exists (
    select 1 from public.decks d
    where d.id = deck_id and d.owner_id = (select auth.uid()) and d.source_kind = 'user'
  ))
  with check (exists (
    select 1 from public.decks d
    where d.id = deck_id and d.owner_id = (select auth.uid()) and d.source_kind = 'user'
  ));
create policy "cards_editor_write" on public.cards
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "exercises_read_published" on public.exercises
  for select to anon, authenticated
  using (
    is_published and (
      (lesson_id is not null and public.is_published_lesson(lesson_id))
      or (unit_id is not null and public.is_published_unit(unit_id))
    )
    or (select public.is_content_editor())
  );
create policy "exercises_editor_write" on public.exercises
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));
create policy "exercise_keys_editor_only" on public.exercise_answer_keys
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "quizzes_read_published" on public.quizzes
  for select to anon, authenticated
  using (
    is_published and (
      (unit_id is not null and public.is_published_unit(unit_id))
      or (level_id is not null and public.is_published_level(level_id))
      or quiz_kind = 'placement'
    )
    or (select public.is_content_editor())
  );
create policy "quizzes_editor_write" on public.quizzes
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "questions_read_published_quiz" on public.quiz_questions
  for select to anon, authenticated
  using (exists (
    select 1 from public.quizzes q
    where q.id = quiz_id and q.is_published
      and (
        (q.unit_id is not null and public.is_published_unit(q.unit_id))
        or (q.level_id is not null and public.is_published_level(q.level_id))
        or q.quiz_kind = 'placement'
      )
  ) or (select public.is_content_editor()));
create policy "questions_editor_write" on public.quiz_questions
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));
create policy "question_keys_editor_only" on public.quiz_question_keys
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

-- Attempts, answers, progress, and scheduler writes are made by validated,
-- authorized server handlers. Clients receive own-row SELECT access only.
create policy "attempts_select_own" on public.quiz_attempts
  for select to authenticated using (learner_id = (select auth.uid()));
create policy "answers_select_own_attempt" on public.quiz_answers
  for select to authenticated using (exists (
    select 1 from public.quiz_attempts a
    where a.id = attempt_id and a.learner_id = (select auth.uid())
  ));

create policy "lesson_progress_select_own" on public.lesson_progress
  for select to authenticated using (learner_id = (select auth.uid()));
create policy "unit_progress_select_own" on public.unit_progress
  for select to authenticated using (learner_id = (select auth.uid()));
create policy "card_reviews_select_own" on public.card_reviews
  for select to authenticated using (learner_id = (select auth.uid()));
create policy "review_events_select_own" on public.card_review_events
  for select to authenticated using (learner_id = (select auth.uid()));
create policy "placement_select_own" on public.placement_attempts
  for select to authenticated using (learner_id = (select auth.uid()));
create policy "skill_scores_select_own" on public.skill_scores
  for select to authenticated using (learner_id = (select auth.uid()));
create policy "learner_badges_select_own" on public.learner_badges
  for select to authenticated using (learner_id = (select auth.uid()));

create policy "playlists_read_published_or_owned" on public.playlists
  for select to authenticated
  using ((is_published and owner_id is null)
    or owner_id = (select auth.uid())
    or (select public.is_content_editor()));
create policy "playlists_insert_owned" on public.playlists
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "playlists_update_owned" on public.playlists
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "playlists_editor_write" on public.playlists
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "playlist_items_read_visible_playlist" on public.playlist_items
  for select to authenticated
  using (exists (
    select 1 from public.playlists p
    where p.id = playlist_id
      and ((p.is_published and p.owner_id is null)
        or p.owner_id = (select auth.uid())
        or (select public.is_content_editor()))
  ));
create policy "playlist_items_write_owned_playlist" on public.playlist_items
  for all to authenticated
  using (exists (
    select 1 from public.playlists p
    where p.id = playlist_id and p.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.playlists p
    where p.id = playlist_id and p.owner_id = (select auth.uid())
  ));
create policy "playlist_items_editor_write" on public.playlist_items
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "badges_read_published" on public.badges
  for select to anon, authenticated
  using (is_published or (select public.is_content_editor()));
create policy "badges_editor_write" on public.badges
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "posts_read_published_or_owned" on public.posts
  for select to authenticated
  using (status = 'published' or owner_id = (select auth.uid())
    or (select public.is_content_editor()));
create policy "posts_insert_pending_own" on public.posts
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and status = 'pending');
create policy "posts_update_pending_own" on public.posts
  for update to authenticated
  using (owner_id = (select auth.uid()) and status = 'pending')
  with check (owner_id = (select auth.uid()) and status = 'pending');
create policy "posts_editor_moderate" on public.posts
  for all to authenticated
  using ((select public.is_content_editor()))
  with check ((select public.is_content_editor()));

create policy "subscriptions_select_own" on public.subscriptions
  for select to authenticated using (learner_id = (select auth.uid()));

-- Explicit table grants make the RLS policies effective even when project
-- default privileges differ from Supabase's usual template.
grant usage on schema public to anon, authenticated;

grant select on public.levels, public.units, public.lessons, public.lesson_steps,
  public.video_lessons, public.podcast_episodes, public.workbooks,
  public.workbook_exercises, public.media_assets, public.vocabulary_items,
  public.exercises, public.quizzes, public.quiz_questions, public.badges
  to anon, authenticated;
grant insert, update, delete on public.levels, public.units, public.lessons,
  public.lesson_steps, public.video_lessons, public.podcast_episodes,
  public.workbooks, public.media_assets, public.vocabulary_items,
  public.exercises, public.quizzes, public.quiz_questions, public.badges
  to authenticated;

grant select, insert, update, delete on public.decks, public.cards,
  public.playlists, public.playlist_items, public.posts to authenticated;
grant select on public.learner_goals, public.quiz_attempts, public.quiz_answers,
  public.lesson_progress, public.unit_progress, public.card_reviews,
  public.card_review_events, public.learner_badges, public.placement_attempts,
  public.skill_scores, public.subscriptions to authenticated;
grant select, insert, update on public.learner_goals to authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, ui_locale, study_timezone, accessibility_preferences)
  on public.profiles to authenticated;
grant select, insert, update on public.posts to authenticated;
grant select, insert, update, delete on public.decks, public.cards,
  public.playlists, public.playlist_items to authenticated;
grant select, insert, update, delete on public.levels, public.units,
  public.lessons, public.lesson_steps, public.video_lessons,
  public.podcast_episodes, public.workbooks, public.workbook_exercises,
  public.workbook_answer_keys,
  public.media_assets, public.vocabulary_items, public.exercises,
  public.exercise_answer_keys, public.quizzes,
  public.quiz_questions, public.quiz_question_keys, public.badges to authenticated;

grant select, insert, update, delete on public.exercise_answer_keys,
  public.quiz_question_keys, public.workbook_answer_keys to authenticated;

-- No client write policies are defined for server-owned result, billing, or
-- progress tables. Trusted server handlers use the service role after checking
-- the authenticated learner and validating all submitted values.

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'levels', 'units', 'media_assets', 'lessons', 'lesson_steps',
    'video_lessons', 'podcast_episodes', 'workbooks',
    'vocabulary_items', 'decks', 'exercises', 'quizzes', 'posts',
    'learner_goals', 'profiles', 'lesson_progress', 'unit_progress',
    'card_reviews', 'playlists'
  ]
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute procedure public.set_updated_at()',
      table_name
    );
  end loop;
end;
$$;
