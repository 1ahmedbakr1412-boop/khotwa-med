-- Khotwa Med — Supabase schema (run in Supabase → SQL Editor)
-- Phase 2/3 production step: Auth + Postgres + Storage with per-user isolation (RLS).
-- Every row carries user_id; Row Level Security policies below mean a user can
-- ONLY read/write their own rows, even if they guess another user's id.

create extension if not exists pgcrypto;
create extension if not exists vector;

create table if not exists public.notebooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, course text default '', color text default '#1e7661',
  created_at timestamptz default now()
);
create table if not exists public.sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  notebook_id uuid references public.notebooks(id) on delete cascade,
  file_name text not null, size_bytes bigint default 0, page_count int default 0,
  status text default 'ready', created_at timestamptz default now()
);
create table if not exists public.chunks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_id uuid references public.sources(id) on delete cascade,
  notebook_id uuid references public.notebooks(id) on delete cascade,
  page int not null, heading text default '', body text not null, kind text default 'text',
  embedding vector(1536)  -- optional: enable pgvector extension for semantic search later
);
create table if not exists public.guides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  notebook_id uuid references public.notebooks(id) on delete cascade,
  content jsonb not null, created_at timestamptz default now()
);
create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  notebook_id uuid references public.notebooks(id) on delete cascade,
  front text not null, back text not null, page int, topic text default '',
  ease float default 2.5, interval_days int default 0, reps int default 0,
  lapses int default 0, due_at timestamptz default now()
);
-- Synced app document per user (the app's working store today; accounts are isolated by RLS)
create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);
create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  notebook_id uuid references public.notebooks(id) on delete cascade,
  topic text default '', correct boolean not null, mode text default 'quiz',
  created_at timestamptz default now()
);

-- Row Level Security: each user sees ONLY their own data
do $$
declare t text;
begin
  foreach t in array array['notebooks','sources','chunks','guides','flashcards','attempts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

-- Private Storage bucket for PDFs (create in dashboard: Storage → New bucket "lectures", private)
-- Then add a storage policy so users can only access files under their own folder:
--   bucket = 'lectures', path = {user_id}/{notebook_id}/file.pdf
--   create policy "own files" on storage.objects for all
--     using (bucket_id = 'lectures' and (storage.foldername(name))[1] = auth.uid()::text)
--     with check (bucket_id = 'lectures' and (storage.foldername(name))[1] = auth.uid()::text);

-- Executable version (run this in the SQL Editor after creating the bucket):
drop policy if exists "own files" on storage.objects;
create policy "own files" on storage.objects for all
  using (bucket_id = 'lectures' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'lectures' and (storage.foldername(name))[1] = auth.uid()::text);
