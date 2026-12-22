-- Dart Score Club — PostgreSQL foundation
-- Apply with: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/001_initial.sql
-- This migration is groundwork only; the current Dart server does not connect to it yet.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  password_hash TEXT,
  email_verified_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'pending', 'disabled', 'deleted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uq ON users (lower(email));

CREATE TABLE IF NOT EXISTS player_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name VARCHAR(30) NOT NULL,
  avatar_url TEXT,
  home_club_id UUID,
  country_code CHAR(2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS auth_sessions_user_idx ON auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS auth_sessions_expiry_idx ON auth_sessions(expires_at)
  WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS clubs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name VARCHAR(80) NOT NULL,
  slug VARCHAR(90) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS club_members (
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'player'
    CHECK (role IN ('owner', 'admin', 'captain', 'player')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (club_id, user_id)
);

CREATE INDEX IF NOT EXISTS club_members_user_idx ON club_members(user_id);

ALTER TABLE player_profiles
  ADD CONSTRAINT player_profiles_home_club_fk
  FOREIGN KEY (home_club_id) REFERENCES clubs(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS match_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  game_mode TEXT NOT NULL CHECK (game_mode IN ('301', '501', '701', 'Cricket')),
  double_in BOOLEAN NOT NULL DEFAULT false,
  double_out BOOLEAN NOT NULL DEFAULT true,
  legs_to_win SMALLINT NOT NULL DEFAULT 1 CHECK (legs_to_win BETWEEN 1 AND 99),
  sets_to_win SMALLINT NOT NULL DEFAULT 1 CHECK (sets_to_win BETWEEN 1 AND 99),
  status TEXT NOT NULL DEFAULT 'completed'
    CHECK (status IN ('in_progress', 'completed', 'abandoned')),
  winner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'online'
    CHECK (source IN ('local', 'online', 'imported')),
  rules_version SMALLINT NOT NULL DEFAULT 1,
  extra JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS match_history_created_by_date_idx
  ON match_history(created_by, created_at DESC);
CREATE INDEX IF NOT EXISTS match_history_winner_date_idx
  ON match_history(winner_user_id, completed_at DESC)
  WHERE winner_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS match_players (
  match_id UUID NOT NULL REFERENCES match_history(id) ON DELETE CASCADE,
  seat SMALLINT NOT NULL CHECK (seat BETWEEN 0 AND 7),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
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

CREATE INDEX IF NOT EXISTS match_players_user_idx ON match_players(user_id, match_id)
  WHERE user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS match_legs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES match_history(id) ON DELETE CASCADE,
  leg_number SMALLINT NOT NULL CHECK (leg_number > 0),
  set_number SMALLINT NOT NULL DEFAULT 1 CHECK (set_number > 0),
  starting_seat SMALLINT NOT NULL CHECK (starting_seat BETWEEN 0 AND 7),
  winner_seat SMALLINT CHECK (winner_seat BETWEEN 0 AND 7),
  darts_thrown SMALLINT NOT NULL DEFAULT 0 CHECK (darts_thrown >= 0),
  completed_at TIMESTAMPTZ,
  UNIQUE (match_id, set_number, leg_number)
);

CREATE INDEX IF NOT EXISTS match_legs_match_idx ON match_legs(match_id, set_number, leg_number);

COMMIT;
