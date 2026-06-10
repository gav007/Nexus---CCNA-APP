-- Question flags and personal notes.
-- Stored separately in Postgres, then merged back into progress.questionStats
-- by the app so the frontend has one simple progress shape.

create table if not exists public.question_notes (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  question_id     text not null,
  source_id       text,
  course          text,
  module_title    text,
  source_type     text,
  question_text   text,
  correct_answers text[] not null default '{}',
  flagged         boolean not null default false,
  note            text not null default '',
  updated_at      timestamptz not null default now(),
  constraint question_notes_user_question_unique unique (user_id, question_id),
  constraint question_notes_note_length check (char_length(note) <= 500)
);

create index if not exists question_notes_user_updated_idx
  on public.question_notes (user_id, updated_at desc);

grant select, insert, update, delete on public.question_notes to authenticated;

alter table public.question_notes enable row level security;

drop policy if exists own_question_notes on public.question_notes;
create policy own_question_notes on public.question_notes
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
