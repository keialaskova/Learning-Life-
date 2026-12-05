-- Level Up shared XP ledger for Learning Life and LifeLog.
-- Run once in the existing Supabase project. Additive only; no existing app records are changed.

CREATE TABLE IF NOT EXISTS public.levelup_xp_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_key text NOT NULL CHECK (length(event_key) BETWEEN 1 AND 200),
  event_type text NOT NULL CHECK (event_type IN (
    'task_completed','habit_completed','daily_tasks_bonus','goal_completed',
    'journal_entry','bible_reading','savings_milestone',
    'work_session_completed','life_activity_recorded'
  )),
  source_app text NOT NULL CHECK (source_app IN ('working-life','lifelog')),
  xp integer NOT NULL CHECK (xp > 0),
  detail text NOT NULL DEFAULT '',
  activity_day date NOT NULL DEFAULT CURRENT_DATE,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  is_reversed boolean NOT NULL DEFAULT false,
  reversed_at timestamptz,
  UNIQUE(user_id,event_key)
);

ALTER TABLE public.levelup_xp_events ADD COLUMN IF NOT EXISTS is_reversed boolean NOT NULL DEFAULT false;
ALTER TABLE public.levelup_xp_events ADD COLUMN IF NOT EXISTS reversed_at timestamptz;
CREATE INDEX IF NOT EXISTS levelup_xp_events_user_created_idx
  ON public.levelup_xp_events(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS levelup_xp_events_user_type_day_idx
  ON public.levelup_xp_events(user_id,event_type,activity_day);

ALTER TABLE public.levelup_xp_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can read their own Level Up events" ON public.levelup_xp_events;
CREATE POLICY "Users can read their own Level Up events"
  ON public.levelup_xp_events FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
REVOKE ALL ON public.levelup_xp_events FROM anon, authenticated;
GRANT SELECT ON public.levelup_xp_events TO authenticated;

CREATE OR REPLACE FUNCTION public.award_levelup_xp(
  p_event_key text,
  p_event_type text,
  p_source_app text,
  p_detail text DEFAULT '',
  p_activity_day date DEFAULT CURRENT_DATE,
  p_occurred_at timestamptz DEFAULT now()
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_xp integer;
  v_reset_at timestamptz;
  v_changed integer := 0;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in to save Level Up progress.'; END IF;
  IF p_event_key IS NULL OR length(p_event_key) < 1 OR length(p_event_key) > 200 THEN
    RAISE EXCEPTION 'Invalid Level Up event key.';
  END IF;
  IF p_source_app NOT IN ('working-life','lifelog') THEN RAISE EXCEPTION 'Invalid source app.'; END IF;
  v_xp := CASE p_event_type
    WHEN 'task_completed' THEN 10
    WHEN 'habit_completed' THEN 5
    WHEN 'daily_tasks_bonus' THEN 25
    WHEN 'goal_completed' THEN 100
    WHEN 'journal_entry' THEN 5
    WHEN 'bible_reading' THEN 10
    WHEN 'savings_milestone' THEN 50
    WHEN 'work_session_completed' THEN 10
    WHEN 'life_activity_recorded' THEN 5
    ELSE NULL
  END;
  IF v_xp IS NULL THEN RAISE EXCEPTION 'Unknown Level Up activity.'; END IF;

  -- Serialize with account reset; ignore offline events that predate the app's reset marker.
  PERFORM pg_advisory_xact_lock(16789, 9001);
  IF to_regclass('public.user_app_data') IS NOT NULL THEN
    SELECT COALESCE(NULLIF(payload->>'createdAt','')::timestamptz,updated_at)
      INTO v_reset_at
      FROM public.user_app_data
     WHERE user_id = v_user AND app_id = p_source_app AND data_key = '__account_reset_marker_v1__'
     LIMIT 1;
  END IF;
  IF v_reset_at IS NOT NULL AND COALESCE(p_occurred_at,now()) < v_reset_at THEN
    RETURN jsonb_build_object('awarded',false,'xp',0,'reason','activity_predates_reset');
  END IF;

  INSERT INTO public.levelup_xp_events(user_id,event_key,event_type,source_app,xp,detail,activity_day,occurred_at,is_reversed,reversed_at)
  VALUES(v_user,p_event_key,p_event_type,p_source_app,v_xp,COALESCE(left(p_detail,160),''),COALESCE(p_activity_day,CURRENT_DATE),COALESCE(p_occurred_at,now()),false,null)
  ON CONFLICT(user_id,event_key) DO UPDATE
    SET is_reversed = false, reversed_at = null
    WHERE public.levelup_xp_events.is_reversed = true;
  GET DIAGNOSTICS v_changed = ROW_COUNT;
  RETURN jsonb_build_object('awarded',v_changed=1,'xp',CASE WHEN v_changed=1 THEN v_xp ELSE 0 END);
END;
$$;
REVOKE ALL ON FUNCTION public.award_levelup_xp(text,text,text,text,date,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.award_levelup_xp(text,text,text,text,date,timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.reverse_levelup_xp(p_event_key text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_changed integer := 0;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in to update Level Up progress.'; END IF;
  IF p_event_key IS NULL OR length(p_event_key) < 1 OR length(p_event_key) > 200 THEN
    RAISE EXCEPTION 'Invalid Level Up event key.';
  END IF;
  UPDATE public.levelup_xp_events
     SET is_reversed = true, reversed_at = now()
   WHERE user_id = v_user AND event_key = p_event_key AND is_reversed = false;
  GET DIAGNOSTICS v_changed = ROW_COUNT;
  RETURN jsonb_build_object('reversed',v_changed=1);
END;
$$;
REVOKE ALL ON FUNCTION public.reverse_levelup_xp(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reverse_levelup_xp(text) TO authenticated;

-- Clear only the XP belonging to the app scope the user reset.
CREATE OR REPLACE FUNCTION public.clear_levelup_xp_on_app_reset()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE v_scope text := COALESCE(NEW.payload->>'scope','');
BEGIN
  IF NEW.data_key <> '__account_reset_marker_v1__' THEN RETURN NEW; END IF;
  IF v_scope = 'both' THEN
    DELETE FROM public.levelup_xp_events WHERE user_id = NEW.user_id;
  ELSIF v_scope IN ('working-life','lifelog') THEN
    DELETE FROM public.levelup_xp_events WHERE user_id = NEW.user_id AND source_app = v_scope;
  END IF;
  RETURN NEW;
END;
$$;
DO $$ BEGIN
  IF to_regclass('public.user_app_data') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_clear_levelup_xp_on_app_reset ON public.user_app_data;
    CREATE TRIGGER trg_clear_levelup_xp_on_app_reset
    AFTER INSERT OR UPDATE OF payload, data_key ON public.user_app_data
    FOR EACH ROW WHEN (NEW.data_key = '__account_reset_marker_v1__')
    EXECUTE FUNCTION public.clear_levelup_xp_on_app_reset();
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.clear_levelup_xp_on_app_reset() FROM PUBLIC,anon,authenticated;
