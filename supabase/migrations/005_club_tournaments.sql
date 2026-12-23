create table if not exists public.club_tournaments (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  tournament_date date not null,
  format text not null default 'Amical',
  players text[] not null default '{}',
  status text not null default 'planned' check (status in ('planned','in_progress','completed')),
  winner text not null default '',
  created_at timestamptz not null default now()
);
alter table public.club_tournaments enable row level security;
drop policy if exists "Authenticated users can view club tournaments" on public.club_tournaments;
create policy "Authenticated users can view club tournaments"
  on public.club_tournaments for select to authenticated using (true);
drop policy if exists "Users can create their own club tournaments" on public.club_tournaments;
create policy "Users can create their own club tournaments"
  on public.club_tournaments for insert to authenticated with check (auth.uid() = created_by);
drop policy if exists "Creators can update their own club tournaments" on public.club_tournaments;
create policy "Creators can update their own club tournaments"
  on public.club_tournaments for update to authenticated using (auth.uid() = created_by)
  with check (auth.uid() = created_by);
grant select, insert, update on public.club_tournaments to authenticated;
