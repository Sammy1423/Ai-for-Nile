-- AI Study Platform Database Schema
-- Target: Supabase / PostgreSQL

create extension if not exists "pgcrypto";

-- ---------- Enums ----------

do $$ begin
  create type note_status as enum ('uploaded', 'processing', 'completed', 'failed');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type question_type as enum ('mcq', 'short_answer', 'essay', 'true_false');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type difficulty_level as enum ('easy', 'medium', 'hard');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type user_plan as enum ('free', 'student', 'premium', 'admin');
exception
  when duplicate_object then null;
end $$;

-- ---------- Helper ----------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- Profiles ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text not null,
  school text,
  plan user_plan not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- ---------- Courses ----------

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  code text,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists courses_user_id_idx on public.courses(user_id);

drop trigger if exists set_courses_updated_at on public.courses;
create trigger set_courses_updated_at
before update on public.courses
for each row execute function public.set_updated_at();

-- ---------- Uploaded Notes ----------

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  file_path text,
  file_url text,
  file_type text,
  file_size_bytes bigint,
  extracted_text text,
  status note_status not null default 'uploaded',
  processing_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notes_user_id_idx on public.notes(user_id);
create index if not exists notes_course_id_idx on public.notes(course_id);
create index if not exists notes_status_idx on public.notes(status);

drop trigger if exists set_notes_updated_at on public.notes;
create trigger set_notes_updated_at
before update on public.notes
for each row execute function public.set_updated_at();

-- ---------- Study Packs ----------

create table if not exists public.study_packs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  note_id uuid references public.notes(id) on delete cascade,
  title text not null,
  summary text,
  key_points jsonb not null default '[]'::jsonb,
  important_terms jsonb not null default '[]'::jsonb,
  study_checklist jsonb not null default '[]'::jsonb,
  model_provider text,
  model_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists study_packs_user_id_idx on public.study_packs(user_id);
create index if not exists study_packs_course_id_idx on public.study_packs(course_id);
create index if not exists study_packs_note_id_idx on public.study_packs(note_id);

drop trigger if exists set_study_packs_updated_at on public.study_packs;
create trigger set_study_packs_updated_at
before update on public.study_packs
for each row execute function public.set_updated_at();

-- ---------- Flashcards ----------

create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  study_pack_id uuid not null references public.study_packs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  front text not null,
  back text not null,
  difficulty difficulty_level not null default 'medium',
  times_reviewed integer not null default 0,
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists flashcards_study_pack_id_idx on public.flashcards(study_pack_id);
create index if not exists flashcards_user_id_idx on public.flashcards(user_id);

drop trigger if exists set_flashcards_updated_at on public.flashcards;
create trigger set_flashcards_updated_at
before update on public.flashcards
for each row execute function public.set_updated_at();

-- ---------- Exam Questions ----------

create table if not exists public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  study_pack_id uuid not null references public.study_packs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question text not null,
  answer text,
  options jsonb not null default '[]'::jsonb,
  question_type question_type not null default 'short_answer',
  difficulty difficulty_level not null default 'medium',
  explanation text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists exam_questions_study_pack_id_idx on public.exam_questions(study_pack_id);
create index if not exists exam_questions_user_id_idx on public.exam_questions(user_id);
create index if not exists exam_questions_type_idx on public.exam_questions(question_type);

drop trigger if exists set_exam_questions_updated_at on public.exam_questions;
create trigger set_exam_questions_updated_at
before update on public.exam_questions
for each row execute function public.set_updated_at();

-- ---------- Quiz Attempts ----------

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  study_pack_id uuid not null references public.study_packs(id) on delete cascade,
  score integer not null default 0,
  total_questions integer not null default 0,
  answers jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  constraint quiz_attempts_valid_score check (score >= 0 and total_questions >= 0 and score <= total_questions)
);

create index if not exists quiz_attempts_user_id_idx on public.quiz_attempts(user_id);
create index if not exists quiz_attempts_study_pack_id_idx on public.quiz_attempts(study_pack_id);

-- ---------- Usage Limits ----------

create table if not exists public.usage_limits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  plan user_plan not null default 'free',
  uploads_used integer not null default 0,
  ai_generations_used integer not null default 0,
  upload_limit integer not null default 3,
  ai_generation_limit integer not null default 3,
  reset_at timestamptz not null default (now() + interval '1 month'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint usage_limits_non_negative check (
    uploads_used >= 0 and
    ai_generations_used >= 0 and
    upload_limit >= 0 and
    ai_generation_limit >= 0
  )
);

drop trigger if exists set_usage_limits_updated_at on public.usage_limits;
create trigger set_usage_limits_updated_at
before update on public.usage_limits
for each row execute function public.set_updated_at();

-- ---------- New User Bootstrap ----------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;

  insert into public.usage_limits (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------- Row Level Security ----------

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.notes enable row level security;
alter table public.study_packs enable row level security;
alter table public.flashcards enable row level security;
alter table public.exam_questions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.usage_limits enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
on public.profiles for select
using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
on public.profiles for update
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "Users can manage own courses" on public.courses;
create policy "Users can manage own courses"
on public.courses for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can manage own notes" on public.notes;
create policy "Users can manage own notes"
on public.notes for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can manage own study packs" on public.study_packs;
create policy "Users can manage own study packs"
on public.study_packs for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can manage own flashcards" on public.flashcards;
create policy "Users can manage own flashcards"
on public.flashcards for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can manage own exam questions" on public.exam_questions;
create policy "Users can manage own exam questions"
on public.exam_questions for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can manage own quiz attempts" on public.quiz_attempts;
create policy "Users can manage own quiz attempts"
on public.quiz_attempts for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can view own usage limits" on public.usage_limits;
create policy "Users can view own usage limits"
on public.usage_limits for select
using (auth.uid() = user_id);

-- Usage counters should usually be updated by trusted backend code using the service role.

-- ---------- Optional Supabase Storage Setup ----------
-- Run this if you want a private bucket for lecture note uploads.

insert into storage.buckets (id, name, public)
values ('lecture-notes', 'lecture-notes', false)
on conflict (id) do nothing;

drop policy if exists "Users can upload own lecture notes" on storage.objects;
create policy "Users can upload own lecture notes"
on storage.objects for insert
with check (
  bucket_id = 'lecture-notes'
  and auth.uid()::text = (storage.foldername(name))[1]
);

drop policy if exists "Users can view own lecture notes" on storage.objects;
create policy "Users can view own lecture notes"
on storage.objects for select
using (
  bucket_id = 'lecture-notes'
  and auth.uid()::text = (storage.foldername(name))[1]
);

drop policy if exists "Users can update own lecture notes" on storage.objects;
create policy "Users can update own lecture notes"
on storage.objects for update
using (
  bucket_id = 'lecture-notes'
  and auth.uid()::text = (storage.foldername(name))[1]
)
with check (
  bucket_id = 'lecture-notes'
  and auth.uid()::text = (storage.foldername(name))[1]
);

drop policy if exists "Users can delete own lecture notes" on storage.objects;
create policy "Users can delete own lecture notes"
on storage.objects for delete
using (
  bucket_id = 'lecture-notes'
  and auth.uid()::text = (storage.foldername(name))[1]
);
