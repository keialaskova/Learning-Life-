-- Working Life + LifeLog secure account reset setup
-- Run once in Supabase SQL Editor BEFORE deploying the new app ZIPs.
-- The RPC only acts on auth.uid(); it cannot accept another user's ID.

ALTER TABLE public.user_app_data
  ADD COLUMN IF NOT EXISTS reset_marker_id text;
ALTER TABLE public.shared_money_transactions
  ADD COLUMN IF NOT EXISTS reset_marker_id text;

-- The task setup may be installed separately; make existing task tables reset-aware too.
ALTER TABLE IF EXISTS public.shared_tasks ADD COLUMN IF NOT EXISTS reset_marker_id text;
ALTER TABLE IF EXISTS public.shared_task_completions ADD COLUMN IF NOT EXISTS reset_marker_id text;

DROP FUNCTION IF EXISTS public.reset_account_app_data(text);

CREATE OR REPLACE FUNCTION public.reset_account_app_data(p_scope text, p_current_device_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_id uuid := gen_random_uuid();
  v_created_at timestamptz := clock_timestamp();
  v_apps text[];
  v_app text;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to reset app data.';
  END IF;
  IF p_scope IS NULL OR p_scope NOT IN ('lifelog', 'working-life', 'both') THEN
    RAISE EXCEPTION 'Invalid reset scope.';
  END IF;
  IF p_current_device_id IS NULL OR length(p_current_device_id) < 8 OR length(p_current_device_id) > 128 THEN
    RAISE EXCEPTION 'Invalid reset device identifier.';
  END IF;

  -- Serialize reset with app-data and money writes before rows are locked.
  PERFORM pg_advisory_xact_lock(16789, 9001);

  IF p_scope = 'both' THEN
    v_apps := ARRAY['working-life', 'lifelog'];
  ELSE
    v_apps := ARRAY[p_scope];
  END IF;

  -- Persist reset markers first. A device that reconnects later checks these before syncing.
  FOREACH v_app IN ARRAY v_apps LOOP
    INSERT INTO public.user_app_data (user_id, app_id, data_key, payload, reset_marker_id, updated_at)
    VALUES (v_user, v_app, '__account_reset_marker_v1__',
      jsonb_build_object('id', v_id::text, 'scope', p_scope, 'createdAt', v_created_at, 'deviceId', p_current_device_id),
      v_id::text, v_created_at)
    ON CONFLICT (user_id, app_id, data_key) DO UPDATE
      SET payload = EXCLUDED.payload, reset_marker_id = EXCLUDED.reset_marker_id, updated_at = EXCLUDED.updated_at;
  END LOOP;

  DELETE FROM public.user_app_data
   WHERE user_id = v_user
     AND app_id = ANY(v_apps)
     AND data_key <> '__account_reset_marker_v1__';

  IF p_scope = 'both' THEN
    DELETE FROM public.shared_money_transactions WHERE user_id = v_user;
  ELSE
    DELETE FROM public.shared_money_transactions
     WHERE user_id = v_user AND origin_app = p_scope;
  END IF;

  -- Work sessions belong to LifeLog. Use dynamic SQL so this setup can also be
  -- installed before COORDINATED-SYNC-SETUP.sql creates the new table.
  IF p_scope IN ('lifelog', 'both')
     AND to_regclass('public.shared_work_sessions') IS NOT NULL THEN
    EXECUTE 'DELETE FROM public.shared_work_sessions WHERE user_id = $1' USING v_user;
  END IF;

  -- Shared task definitions belong to Learning Life. Their completions cascade on delete.
  IF p_scope IN ('working-life', 'both')
     AND to_regclass('public.shared_tasks') IS NOT NULL THEN
    EXECUTE 'DELETE FROM public.shared_tasks WHERE user_id = $1' USING v_user;
  ELSIF p_scope = 'lifelog'
     AND to_regclass('public.shared_task_completions') IS NOT NULL THEN
    -- A LifeLog-only reset clears activity completions but keeps Learning Life task definitions.
    EXECUTE 'DELETE FROM public.shared_task_completions WHERE user_id = $1 AND source_app = ''lifelog''' USING v_user;
  END IF;

  RETURN jsonb_build_object('id', v_id::text, 'scope', p_scope, 'apps', to_jsonb(v_apps), 'createdAt', v_created_at);
END;
$$;

REVOKE ALL ON FUNCTION public.reset_account_app_data(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_account_app_data(text, text) TO authenticated;

-- A statement-level lock is taken before row locks, preventing reset/upload deadlocks.
-- These small personal-app tables have low write volume, so one shared lock is acceptable.
CREATE OR REPLACE FUNCTION public.lock_account_sync_writes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(16789, 9001);
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_lock_user_app_data_writes ON public.user_app_data;
CREATE TRIGGER trg_lock_user_app_data_writes
  BEFORE INSERT OR UPDATE ON public.user_app_data
  FOR EACH STATEMENT EXECUTE FUNCTION public.lock_account_sync_writes();
DROP TRIGGER IF EXISTS trg_lock_shared_money_writes ON public.shared_money_transactions;
CREATE TRIGGER trg_lock_shared_money_writes
  BEFORE INSERT OR UPDATE ON public.shared_money_transactions
  FOR EACH STATEMENT EXECUTE FUNCTION public.lock_account_sync_writes();
REVOKE ALL ON FUNCTION public.lock_account_sync_writes() FROM PUBLIC, anon, authenticated;

-- Reject app-data uploads from old app versions that have not applied the latest reset marker.
CREATE OR REPLACE FUNCTION public.enforce_user_app_data_reset_marker()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_marker text;
BEGIN
  IF NEW.data_key = '__account_reset_marker_v1__' THEN
    RETURN NEW;
  END IF;
  SELECT payload ->> 'id' INTO v_marker
    FROM public.user_app_data
   WHERE user_id = NEW.user_id AND app_id = NEW.app_id
     AND data_key = '__account_reset_marker_v1__';
  IF v_marker IS NOT NULL AND NEW.reset_marker_id IS DISTINCT FROM v_marker THEN
    RAISE EXCEPTION 'This device has not applied the latest account reset. Reload and sign in again before syncing.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_user_app_data_reset_marker ON public.user_app_data;
CREATE TRIGGER trg_enforce_user_app_data_reset_marker
  BEFORE INSERT OR UPDATE ON public.user_app_data
  FOR EACH ROW EXECUTE FUNCTION public.enforce_user_app_data_reset_marker();
REVOKE ALL ON FUNCTION public.enforce_user_app_data_reset_marker() FROM PUBLIC, anon, authenticated;

-- Apply the same protection to money rows so older clients cannot restore pre-reset transactions.
CREATE OR REPLACE FUNCTION public.enforce_shared_money_reset_marker()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_marker text;
BEGIN
  SELECT payload ->> 'id' INTO v_marker
    FROM public.user_app_data
   WHERE user_id = NEW.user_id AND app_id = NEW.origin_app
     AND data_key = '__account_reset_marker_v1__';
  IF v_marker IS NOT NULL AND NEW.reset_marker_id IS DISTINCT FROM v_marker THEN
    RAISE EXCEPTION 'This device has not applied the latest money reset. Reload and sign in again before syncing.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_shared_money_reset_marker ON public.shared_money_transactions;
CREATE TRIGGER trg_enforce_shared_money_reset_marker
  BEFORE INSERT OR UPDATE ON public.shared_money_transactions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_shared_money_reset_marker();
REVOKE ALL ON FUNCTION public.enforce_shared_money_reset_marker() FROM PUBLIC, anon, authenticated;


-- Apply the reset marker to shared tasks and completion events as well.
CREATE OR REPLACE FUNCTION public.enforce_shared_task_reset_marker()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_app text;
  v_marker text;
BEGIN
  IF TG_TABLE_NAME = 'shared_tasks' THEN
    v_app := 'working-life';
  ELSE
    v_app := COALESCE(NEW.source_app, 'lifelog');
  END IF;
  SELECT payload ->> 'id' INTO v_marker
    FROM public.user_app_data
   WHERE user_id = NEW.user_id AND app_id = v_app
     AND data_key = '__account_reset_marker_v1__';
  IF v_marker IS NOT NULL AND NEW.reset_marker_id IS DISTINCT FROM v_marker THEN
    RAISE EXCEPTION 'This device has not applied the latest % reset. Reload and sign in again before syncing.', v_app;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_shared_task_reset_marker() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF to_regclass('public.shared_tasks') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_enforce_shared_tasks_reset_marker ON public.shared_tasks';
    EXECUTE 'CREATE TRIGGER trg_enforce_shared_tasks_reset_marker BEFORE INSERT OR UPDATE ON public.shared_tasks FOR EACH ROW EXECUTE FUNCTION public.enforce_shared_task_reset_marker()';
    EXECUTE 'DROP TRIGGER IF EXISTS trg_lock_shared_tasks_writes ON public.shared_tasks';
    EXECUTE 'CREATE TRIGGER trg_lock_shared_tasks_writes BEFORE INSERT OR UPDATE OR DELETE ON public.shared_tasks FOR EACH STATEMENT EXECUTE FUNCTION public.lock_account_sync_writes()';
  END IF;
  IF to_regclass('public.shared_task_completions') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_enforce_shared_task_completions_reset_marker ON public.shared_task_completions';
    EXECUTE 'CREATE TRIGGER trg_enforce_shared_task_completions_reset_marker BEFORE INSERT OR UPDATE ON public.shared_task_completions FOR EACH ROW EXECUTE FUNCTION public.enforce_shared_task_reset_marker()';
    EXECUTE 'DROP TRIGGER IF EXISTS trg_lock_shared_task_completions_writes ON public.shared_task_completions';
    EXECUTE 'CREATE TRIGGER trg_lock_shared_task_completions_writes BEFORE INSERT OR UPDATE OR DELETE ON public.shared_task_completions FOR EACH STATEMENT EXECUTE FUNCTION public.lock_account_sync_writes()';
  END IF;
  IF to_regclass('public.shared_work_sessions') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_lock_shared_work_sessions_writes ON public.shared_work_sessions';
    EXECUTE 'CREATE TRIGGER trg_lock_shared_work_sessions_writes BEFORE INSERT OR UPDATE OR DELETE ON public.shared_work_sessions FOR EACH STATEMENT EXECUTE FUNCTION public.lock_account_sync_writes()';
  END IF;
END;
$$;
