-- Dart Score Club: profils publics des joueurs, modifiables uniquement par leur propriétaire.
create table if not exists public.player_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 30),
  nickname text not null default '' check (char_length(nickname) <= 30),
  bio text not null default '' check (char_length(bio) <= 240),
  photo_data text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.player_profiles enable row level security;
drop policy if exists "Player profiles are visible to everyone" on public.player_profiles;
create policy "Player profiles are visible to everyone"
  on public.player_profiles for select using (true);
drop policy if exists "Players can insert their own profile" on public.player_profiles;
create policy "Players can insert their own profile"
  on public.player_profiles for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "Players can update their own profile" on public.player_profiles;
create policy "Players can update their own profile"
  on public.player_profiles for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select on public.player_profiles to anon, authenticated;
grant insert, update on public.player_profiles to authenticated;
