-- OdaEmUp leaderboard schema.
-- Run in Supabase SQL editor once per project.

create table if not exists public.leaderboard (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kills int not null,
  wave int not null,
  created_at timestamptz not null default now()
);

create index if not exists leaderboard_rank_idx
  on public.leaderboard (kills desc, wave desc, created_at asc);

alter table public.leaderboard enable row level security;

-- Public read.
drop policy if exists "leaderboard_anon_select" on public.leaderboard;
create policy "leaderboard_anon_select"
  on public.leaderboard
  for select
  to anon
  using (true);

-- Public insert with shape validation.
drop policy if exists "leaderboard_anon_insert" on public.leaderboard;
create policy "leaderboard_anon_insert"
  on public.leaderboard
  for insert
  to anon
  with check (
    char_length(name) between 1 and 12
    and kills >= 0
    and wave >= 1
  );
