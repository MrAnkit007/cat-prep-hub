-- CAT Prep Hub — Supabase schema
-- Run this in Supabase Dashboard > SQL Editor (paste the whole file, Run).
-- Free tier is enough for one learner. Never put the service_role key in the repo.
-- Tables are owned per-user: every row has user_id = auth.uid(), enforced by RLS.

-- Enable pgcrypto for gen_random_uuid() if not already enabled
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  target_exam text default 'CAT 2027',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table public.profiles enable row level security;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- ---------------------------------------------------------------- progress (one row per learner, the headline state)
create table if not exists public.progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  xp int default 0,
  streak_days int default 0,
  last_active_date date,
  level int default 1,
  updated_at timestamptz default now()
);
alter table public.progress enable row level security;
drop policy if exists "own progress" on public.progress;
create policy "own progress" on public.progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- module_progress
create table if not exists public.module_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  module_id text not null,
  completed boolean default false,
  mastery int default 0, -- 0-100, 80+ unlocks the next module
  best_quiz_score int,
  updated_at timestamptz default now(),
  unique (user_id, module_id)
);
alter table public.module_progress enable row level security;
drop policy if exists "own module_progress" on public.module_progress;
create policy "own module_progress" on public.module_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- xp_events (audit trail for XP, so totals are never invented)
create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount int not null,
  reason text not null, -- e.g. 'quiz', 'module_complete', 'pomodoro', 'video_watched', 'quest'
  ref_id text,
  created_at timestamptz default now()
);
alter table public.xp_events enable row level security;
drop policy if exists "own xp_events" on public.xp_events;
create policy "own xp_events" on public.xp_events
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- pomodoro_logs
create table if not exists public.pomodoro_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  minutes int not null,
  mode text default 'focus', -- 'focus' | 'break'
  module_id text,
  created_at timestamptz default now()
);
alter table public.pomodoro_logs enable row level security;
drop policy if exists "own pomodoro_logs" on public.pomodoro_logs;
create policy "own pomodoro_logs" on public.pomodoro_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- quiz_attempts (per-module quizzes)
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  module_id text not null,
  score int not null,
  total int not null,
  created_at timestamptz default now()
);
alter table public.quiz_attempts enable row level security;
drop policy if exists "own quiz_attempts" on public.quiz_attempts;
create policy "own quiz_attempts" on public.quiz_attempts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- mock_attempts (full / PYQ-pattern / sectional mocks)
create table if not exists public.mock_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mock_id text not null,
  mock_type text not null, -- 'full' | 'pyq' | 'sectional'
  score int not null,
  total int not null,
  correct int default 0,
  wrong int default 0,
  unattempted int default 0,
  time_seconds int,
  created_at timestamptz default now()
);
alter table public.mock_attempts enable row level security;
drop policy if exists "own mock_attempts" on public.mock_attempts;
create policy "own mock_attempts" on public.mock_attempts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- mistakes (Mistake Book)
create table if not exists public.mistakes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question text not null,
  module_id text,
  correct_answer text,
  user_answer text,
  reviewed boolean default false,
  created_at timestamptz default now()
);
alter table public.mistakes enable row level security;
drop policy if exists "own mistakes" on public.mistakes;
create policy "own mistakes" on public.mistakes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- flashcards (spaced repetition state)
create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id text not null,
  ease int default 0, -- 0 Again, 1 Hard, 2 Good, 3 Easy
  due_date date,
  reviews int default 0,
  updated_at timestamptz default now(),
  unique (user_id, card_id)
);
alter table public.flashcards enable row level security;
drop policy if exists "own flashcards" on public.flashcards;
create policy "own flashcards" on public.flashcards
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- video_watches
create table if not exists public.video_watches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  module_id text not null,
  video_url text,
  watched_at timestamptz default now(),
  unique (user_id, module_id, video_url)
);
alter table public.video_watches enable row level security;
drop policy if exists "own video_watches" on public.video_watches;
create policy "own video_watches" on public.video_watches
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- quests (daily quest claims)
create table if not exists public.quest_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  quest_id text not null,
  claim_date date not null,
  created_at timestamptz default now(),
  unique (user_id, quest_id, claim_date)
);
alter table public.quest_claims enable row level security;
drop policy if exists "own quest_claims" on public.quest_claims;
create policy "own quest_claims" on public.quest_claims
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- official_deadlines (public read, updated only by the daily refresh)
-- Learner-edited dates live in learner_deadlines below and are NEVER overwritten.
create table if not exists public.official_deadlines (
  id text primary key,
  exam text not null,
  event text not null,
  date_text text not null,
  is_estimate boolean default true,
  source text,
  source_url text,
  last_checked timestamptz default now(),
  updated_at timestamptz default now()
);
alter table public.official_deadlines enable row level security;
drop policy if exists "public read official_deadlines" on public.official_deadlines;
create policy "public read official_deadlines" on public.official_deadlines
  for select using (true);
-- No insert/update/delete policy for anon/authenticated users: only the
-- service_role key (used by the GitHub Action secret, never in the repo)
-- or the Supabase dashboard can write this table.

-- ---------------------------------------------------------------- learner_deadlines (user's own dates, never touched by refresh)
create table if not exists public.learner_deadlines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam text not null,
  event text not null,
  date_text text not null,
  note text,
  created_at timestamptz default now()
);
alter table public.learner_deadlines enable row level security;
drop policy if exists "own learner_deadlines" on public.learner_deadlines;
create policy "own learner_deadlines" on public.learner_deadlines
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- seed: official deadlines (estimates until IIMCAT announces CAT 2027)
insert into public.official_deadlines (id, exam, event, date_text, is_estimate, source, source_url) values
  ('cat2027-notification','CAT 2027','Notification released','Late July 2027', true, 'Expected pattern, past CAT cycles', 'https://iimcat.ac.in'),
  ('cat2027-registration','CAT 2027','Registration opens','First week August 2027', true, 'Expected pattern, past CAT cycles', 'https://iimcat.ac.in'),
  ('cat2027-reg-close','CAT 2027','Registration closes','Third week September 2027', true, 'Expected pattern, past CAT cycles', 'https://iimcat.ac.in'),
  ('cat2027-admit','CAT 2027','Admit card','First week November 2027', true, 'Expected pattern, past CAT cycles', 'https://iimcat.ac.in'),
  ('cat2027-exam','CAT 2027','Exam day','Sunday 28 November 2027', true, 'Expected Sunday, past pattern — NOT official yet', 'https://iimcat.ac.in'),
  ('cat2027-result','CAT 2027','Result','Second week December 2027', true, 'Expected pattern, past CAT cycles', 'https://iimcat.ac.in'),
  ('xat2027-exam','XAT 2027','Exam day','Sunday 3 January 2027', false, 'XLRI / xatonline.in', 'https://xatonline.in'),
  ('xat2027-reg-close','XAT 2027','Registration closed','6 December 2026', false, 'XLRI / xatonline.in', 'https://xatonline.in'),
  ('snap2026','SNAP 2026','Exam dates','13, 19, 26 December 2026', false, 'Symbiosis / snaptest.org', 'https://www.snaptest.org'),
  ('mat2026','MAT Dec 2026','PBT / CBT','20 / 27 December 2026', false, 'AIMA', 'https://mat.aima.in'),
  ('nmat2026','NMAT 2026','Exam window ends','20 December 2026', false, 'GMAC', 'https://www.mba.com'),
  ('cmat2027','CMAT 2027','Exam (expected)','7 February 2027', true, 'Expected, NTA pattern', 'https://cmat.nta.ac.in')
on conflict (id) do nothing;

-- ---------------------------------------------------------------- helper: auto-create profile + progress on sign-up
-- Run once. Supabase Auth calls this via Database Webhooks is not needed:
-- the app upserts profile/progress on first login instead (see js/storage.js).
-- This trigger is included as a convenience; it is safe to run.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do nothing;
  insert into public.progress (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
