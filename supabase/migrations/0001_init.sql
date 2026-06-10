-- CCNA Mastery - initial schema
-- Run this in Supabase SQL Editor or apply it as a migration.
-- Login email/password is held by Supabase Auth. These tables store only the
-- authenticated user id, quiz performance, and question-attempt content.

create schema if not exists private;
revoke all on schema private from public;

-- 1. profiles (non-sensitive preferences)
create table if not exists public.profiles (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  weekly_goal int not null default 7 check (weekly_goal between 1 and 365),
  created_at  timestamptz not null default now()
);

-- Auto-create a profile row when a user signs up. Keep the SECURITY DEFINER
-- function outside the exposed public schema.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

drop function if exists public.handle_new_user();

-- 2. quiz_sessions (one row per completed quiz)
create table if not exists public.quiz_sessions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  completed_at     timestamptz not null default now(),
  session_kind     text not null,
  course           text,
  source_id        text not null,
  module_title     text,
  source_type      text not null default 'module',
  score_percentage int not null check (score_percentage between 0 and 100),
  total_questions  int not null check (total_questions >= 0),
  correct_count    int not null check (correct_count >= 0),
  incorrect_count  int not null check (incorrect_count >= 0),
  constraint quiz_sessions_counts_match
    check (correct_count + incorrect_count = total_questions)
);

create index if not exists quiz_sessions_user_recent_idx
  on public.quiz_sessions (user_id, completed_at desc);

create index if not exists quiz_sessions_user_source_idx
  on public.quiz_sessions (user_id, source_id);

-- 3. question_attempts (one row per question; cascades with its session)
create table if not exists public.question_attempts (
  id               uuid primary key default gen_random_uuid(),
  session_id       uuid not null references public.quiz_sessions(id) on delete cascade,
  user_id          uuid not null references auth.users(id) on delete cascade,
  question_id      text not null,
  source_id        text not null,
  course           text,
  module_title     text,
  source_type      text,
  is_correct       boolean not null,
  selected_answers text[] not null default '{}',
  correct_answers  text[] not null default '{}',
  question_text    text,
  created_at       timestamptz not null default now()
);

create index if not exists question_attempts_user_source_idx
  on public.question_attempts (user_id, source_id, is_correct);

create index if not exists question_attempts_session_idx
  on public.question_attempts (session_id);

-- 4. Grants + Row Level Security - users can only touch their own rows
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.quiz_sessions to authenticated;
grant select, insert, update, delete on public.question_attempts to authenticated;

alter table public.profiles enable row level security;
alter table public.quiz_sessions enable row level security;
alter table public.question_attempts enable row level security;

drop policy if exists own_profile on public.profiles;
create policy own_profile on public.profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists own_sessions on public.quiz_sessions;
create policy own_sessions on public.quiz_sessions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists own_attempts on public.question_attempts;
create policy own_attempts on public.question_attempts
  for all to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.quiz_sessions session
      where session.id = session_id
        and session.user_id = (select auth.uid())
    )
  )
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.quiz_sessions session
      where session.id = session_id
        and session.user_id = (select auth.uid())
    )
  );

-- 5. Computed stats - never stored, so they can never go stale.
create or replace view public.v_source_performance
with (security_invoker = on) as
  select
    user_id,
    source_id,
    max(course) as course,
    max(module_title) as module_title,
    max(source_type) as source_type,
    count(*) as attempts,
    count(*) filter (where is_correct) as correct,
    count(*) filter (where not is_correct) as incorrect,
    round(100.0 * count(*) filter (where is_correct) / nullif(count(*), 0)) as accuracy
  from public.question_attempts
  group by user_id, source_id;

create or replace view public.v_progress_summary
with (security_invoker = on) as
  select
    user_id,
    count(*) as sessions_completed,
    coalesce(sum(total_questions), 0) as total_questions,
    coalesce(sum(correct_count), 0) as correct_count,
    case
      when sum(total_questions) > 0
        then round(100.0 * sum(correct_count) / sum(total_questions))
      else 0
    end as average_score
  from public.quiz_sessions
  group by user_id;

grant select on public.v_source_performance to authenticated;
grant select on public.v_progress_summary to authenticated;
