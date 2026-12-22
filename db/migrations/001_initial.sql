-- Dart Score Club — Supabase PostgreSQL foundation
-- Apply in the Supabase SQL Editor or with the Supabase CLI.
-- Authentication is owned by Supabase Auth (auth.users); never store passwords here.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.player_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name VARCHAR(30) NOT NULL
    CHECK (length(trim(display_name)) BETWEEN 1 AND 30),
  avatar_url TEXT,
  home_club_id UUID,
  country_code CHAR(2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.clubs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name VARCHAR(80) NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  slug VARCHAR(90) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.player_profiles
  DROP CONSTRAINT IF EXISTS player_profiles_home_club_fk;
ALTER TABLE public.player_profiles
  ADD CONSTRAINT player_profiles_home_club_fk
  FOREIGN KEY (home_club_id) REFERENCES public.clubs(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.club_members (
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'player'
    CHECK (role IN ('owner', 'admin', 'captain', 'player')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (club_id, user_id)
);

CREATE INDEX IF NOT EXISTS club_members_user_idx
  ON public.club_members(user_id);

CREATE TABLE IF NOT EXISTS public.match_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  game_mode TEXT NOT NULL CHECK (game_mode IN ('301', '501', '701', 'Cricket')),
  double_in BOOLEAN NOT NULL DEFAULT false,
  double_out BOOLEAN NOT NULL DEFAULT true,
  legs_to_win SMALLINT NOT NULL DEFAULT 1 CHECK (legs_to_win BETWEEN 1 AND 99),
  sets_to_win SMALLINT NOT NULL DEFAULT 1 CHECK (sets_to_win BETWEEN 1 AND 99),
  status TEXT NOT NULL DEFAULT 'completed'
    CHECK (status IN ('in_progress', 'completed', 'abandoned')),
  winner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'online'
    CHECK (source IN ('local', 'online', 'imported')),
  rules_version SMALLINT NOT NULL DEFAULT 1,
  idempotency_key UUID,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (created_by, idempotency_key)
);

CREATE INDEX IF NOT EXISTS match_history_created_by_date_idx
  ON public.match_history(created_by, created_at DESC);
CREATE INDEX IF NOT EXISTS match_history_winner_date_idx
  ON public.match_history(winner_user_id, completed_at DESC)
  WHERE winner_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.match_players (
  match_id UUID NOT NULL REFERENCES public.match_history(id) ON DELETE CASCADE,
  seat SMALLINT NOT NULL CHECK (seat BETWEEN 0 AND 7),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  player_name VARCHAR(30) NOT NULL,
  team_name VARCHAR(80),
  final_score INTEGER NOT NULL DEFAULT 0,
  darts_thrown INTEGER NOT NULL DEFAULT 0 CHECK (darts_thrown >= 0),
  three_dart_average NUMERIC(7,2),
  highest_checkout SMALLINT CHECK (highest_checkout BETWEEN 0 AND 180),
  legs_won SMALLINT NOT NULL DEFAULT 0 CHECK (legs_won >= 0),
  sets_won SMALLINT NOT NULL DEFAULT 0 CHECK (sets_won >= 0),
  is_winner BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (match_id, seat),
  CHECK (three_dart_average IS NULL OR three_dart_average >= 0)
);

CREATE INDEX IF NOT EXISTS match_players_user_idx
  ON public.match_players(user_id, match_id)
  WHERE user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.match_legs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.match_history(id) ON DELETE CASCADE,
  leg_number SMALLINT NOT NULL CHECK (leg_number > 0),
  set_number SMALLINT NOT NULL DEFAULT 1 CHECK (set_number > 0),
  starting_seat SMALLINT NOT NULL CHECK (starting_seat BETWEEN 0 AND 7),
  winner_seat SMALLINT CHECK (winner_seat BETWEEN 0 AND 7),
  darts_thrown SMALLINT NOT NULL DEFAULT 0 CHECK (darts_thrown >= 0),
  completed_at TIMESTAMPTZ,
  UNIQUE (match_id, set_number, leg_number)
);

CREATE INDEX IF NOT EXISTS match_legs_match_idx
  ON public.match_legs(match_id, set_number, leg_number);

-- Create a basic profile automatically after Supabase Auth creates an account.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  requested_name TEXT;
BEGIN
  requested_name := NULLIF(trim(NEW.raw_user_meta_data ->> 'display_name'), '');
  INSERT INTO public.player_profiles (user_id, display_name)
  VALUES (
    NEW.id,
    left(COALESCE(requested_name, split_part(COALESCE(NEW.email, 'joueur'), '@', 1), 'joueur'), 30)
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_dartscore ON auth.users;
CREATE TRIGGER on_auth_user_created_dartscore
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Avoid recursive RLS policies when checking whether a user participated in a match.
CREATE OR REPLACE FUNCTION public.can_access_match(target_match_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.match_history mh
    WHERE mh.id = target_match_id
      AND (
        mh.created_by = (SELECT auth.uid())
        OR EXISTS (
          SELECT 1
          FROM public.match_players mp
          WHERE mp.match_id = mh.id
            AND mp.user_id = (SELECT auth.uid())
        )
      )
  );
$$;

ALTER TABLE public.player_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_legs ENABLE ROW LEVEL SECURITY;

-- A player can read and edit only their own profile.
DROP POLICY IF EXISTS "profile_select_own" ON public.player_profiles;
CREATE POLICY "profile_select_own" ON public.player_profiles
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "profile_update_own" ON public.player_profiles;
CREATE POLICY "profile_update_own" ON public.player_profiles
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- Club directory is readable to signed-in users; membership rows are private to each member.
DROP POLICY IF EXISTS "clubs_read_authenticated" ON public.clubs;
CREATE POLICY "clubs_read_authenticated" ON public.clubs
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "club_members_read_own" ON public.club_members;
CREATE POLICY "club_members_read_own" ON public.club_members
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- Match data is readable only by its creator or a registered participant.
DROP POLICY IF EXISTS "match_history_read_participant" ON public.match_history;
CREATE POLICY "match_history_read_participant" ON public.match_history
  FOR SELECT TO authenticated
  USING (public.can_access_match(id));
DROP POLICY IF EXISTS "match_players_read_participant" ON public.match_players;
CREATE POLICY "match_players_read_participant" ON public.match_players
  FOR SELECT TO authenticated
  USING (public.can_access_match(match_id));
DROP POLICY IF EXISTS "match_legs_read_participant" ON public.match_legs;
CREATE POLICY "match_legs_read_participant" ON public.match_legs
  FOR SELECT TO authenticated
  USING (public.can_access_match(match_id));

-- Explicit table grants complement RLS; there are deliberately no client write grants
-- for match data or club administration.
GRANT SELECT, UPDATE ON public.player_profiles TO authenticated;
GRANT SELECT ON public.clubs, public.club_members,
  public.match_history, public.match_players, public.match_legs TO authenticated;
REVOKE ALL ON public.player_profiles, public.clubs, public.club_members,
  public.match_history, public.match_players, public.match_legs FROM anon;

REVOKE ALL ON FUNCTION public.can_access_match(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_access_match(UUID) TO authenticated;

-- No client INSERT/UPDATE/DELETE policies are intentionally defined for matches or clubs.
-- Writes will go through the trusted Dart backend using a server-only service role key.
-- Never put the Supabase service role key in the Web or Android application.

COMMIT;
