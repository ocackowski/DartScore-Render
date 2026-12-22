-- Allow signed-in users to save completed local matches without a service-role key.
-- RLS keeps each match owned by its creator; the RPC writes header and players atomically.
BEGIN;

DROP POLICY IF EXISTS "match_history_insert_own" ON public.match_history;
CREATE POLICY "match_history_insert_own" ON public.match_history
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND status = 'completed'
    AND source = 'local'
    AND (winner_user_id IS NULL OR winner_user_id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "match_players_insert_own_match" ON public.match_players;
CREATE POLICY "match_players_insert_own_match" ON public.match_players
  FOR INSERT TO authenticated
  WITH CHECK (
    (user_id IS NULL OR user_id = (SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.match_history mh
      WHERE mh.id = match_players.match_id
        AND mh.created_by = (SELECT auth.uid())
    )
  );

GRANT INSERT ON public.match_history, public.match_players TO authenticated;

-- Team formats can contain up to 16 individual players (4 teams × 4 members).
ALTER TABLE public.match_players
  DROP CONSTRAINT IF EXISTS match_players_seat_check;
ALTER TABLE public.match_players
  ADD CONSTRAINT match_players_seat_check CHECK (seat BETWEEN 0 AND 31);

CREATE OR REPLACE FUNCTION public.save_completed_match(match_data JSONB)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  current_user_id UUID := auth.uid();
  new_match_id UUID;
  idem UUID;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF jsonb_typeof(match_data) <> 'object'
     OR jsonb_typeof(match_data->'players') <> 'array'
     OR jsonb_array_length(match_data->'players') < 1
     OR jsonb_array_length(match_data->'players') > 32 THEN
    RAISE EXCEPTION 'Invalid match payload';
  END IF;
  IF match_data->>'game_mode' NOT IN ('301','501','701','Cricket') THEN
    RAISE EXCEPTION 'Invalid game mode';
  END IF;
  idem := (match_data->>'idempotency_key')::UUID;

  INSERT INTO public.match_history (
    created_by, game_mode, double_in, double_out, legs_to_win, sets_to_win,
    status, winner_user_id, completed_at, source, idempotency_key, extra
  ) VALUES (
    current_user_id,
    match_data->>'game_mode',
    false,
    COALESCE((match_data->>'double_out')::BOOLEAN, true),
    COALESCE((match_data->>'legs_to_win')::SMALLINT, 1),
    COALESCE((match_data->>'sets_to_win')::SMALLINT, 1),
    'completed',
    NULL,
    now(),
    'local',
    idem,
    COALESCE(match_data->'extra', '{}'::JSONB)
  )
  ON CONFLICT (created_by, idempotency_key) DO NOTHING
  RETURNING id INTO new_match_id;

  IF new_match_id IS NULL THEN
    SELECT id INTO new_match_id
    FROM public.match_history
    WHERE created_by = current_user_id AND idempotency_key = idem;
    RETURN new_match_id;
  END IF;

  INSERT INTO public.match_players (
    match_id, seat, user_id, player_name, team_name, final_score,
    darts_thrown, three_dart_average, legs_won, sets_won, is_winner
  )
  SELECT
    new_match_id, p.seat, NULL, p.player_name, p.team_name, p.final_score,
    p.darts_thrown, p.three_dart_average, p.legs_won, p.sets_won, p.is_winner
  FROM jsonb_to_recordset(match_data->'players') AS p(
    seat SMALLINT,
    player_name VARCHAR(30),
    team_name VARCHAR(80),
    final_score INTEGER,
    darts_thrown INTEGER,
    three_dart_average NUMERIC(7,2),
    legs_won SMALLINT,
    sets_won SMALLINT,
    is_winner BOOLEAN
  );

  RETURN new_match_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_completed_match(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_completed_match(JSONB) TO authenticated;

COMMIT;
